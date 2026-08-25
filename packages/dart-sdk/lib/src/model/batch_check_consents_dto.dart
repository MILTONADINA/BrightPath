//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'batch_check_consents_dto.g.dart';

/// BatchCheckConsentsDto
///
/// Properties:
/// * [userIds] - List of user IDs to check (1..500)
/// * [type] - Consent type to check
@BuiltValue()
abstract class BatchCheckConsentsDto
    implements Built<BatchCheckConsentsDto, BatchCheckConsentsDtoBuilder> {
  /// List of user IDs to check (1..500)
  @BuiltValueField(wireName: r'userIds')
  BuiltList<String> get userIds;

  /// Consent type to check
  @BuiltValueField(wireName: r'type')
  String get type;

  BatchCheckConsentsDto._();

  factory BatchCheckConsentsDto([
    void updates(BatchCheckConsentsDtoBuilder b),
  ]) = _$BatchCheckConsentsDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(BatchCheckConsentsDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<BatchCheckConsentsDto> get serializer =>
      _$BatchCheckConsentsDtoSerializer();
}

class _$BatchCheckConsentsDtoSerializer
    implements PrimitiveSerializer<BatchCheckConsentsDto> {
  @override
  final Iterable<Type> types = const [
    BatchCheckConsentsDto,
    _$BatchCheckConsentsDto,
  ];

  @override
  final String wireName = r'BatchCheckConsentsDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    BatchCheckConsentsDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'userIds';
    yield serializers.serialize(
      object.userIds,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'type';
    yield serializers.serialize(
      object.type,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    BatchCheckConsentsDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(
      serializers,
      object,
      specifiedType: specifiedType,
    ).toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required BatchCheckConsentsDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'userIds':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.userIds.replace(valueDes);
          break;
        case r'type':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.type = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  BatchCheckConsentsDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = BatchCheckConsentsDtoBuilder();
    final serializedList = (serialized as Iterable<Object?>).toList();
    final unhandled = <Object?>[];
    _deserializeProperties(
      serializers,
      serialized,
      specifiedType: specifiedType,
      serializedList: serializedList,
      unhandled: unhandled,
      result: result,
    );
    return result.build();
  }
}
