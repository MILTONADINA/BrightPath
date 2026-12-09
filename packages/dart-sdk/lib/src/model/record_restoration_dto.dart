//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'record_restoration_dto.g.dart';

/// RecordRestorationDto
///
/// Properties:
/// * [intentId] - Client-generated intent id
/// * [reasons] - What was restored and why
@BuiltValue()
abstract class RecordRestorationDto
    implements Built<RecordRestorationDto, RecordRestorationDtoBuilder> {
  /// Client-generated intent id
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// What was restored and why
  @BuiltValueField(wireName: r'reasons')
  String get reasons;

  RecordRestorationDto._();

  factory RecordRestorationDto([void updates(RecordRestorationDtoBuilder b)]) =
      _$RecordRestorationDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RecordRestorationDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RecordRestorationDto> get serializer =>
      _$RecordRestorationDtoSerializer();
}

class _$RecordRestorationDtoSerializer
    implements PrimitiveSerializer<RecordRestorationDto> {
  @override
  final Iterable<Type> types = const [
    RecordRestorationDto,
    _$RecordRestorationDto,
  ];

  @override
  final String wireName = r'RecordRestorationDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RecordRestorationDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'reasons';
    yield serializers.serialize(
      object.reasons,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    RecordRestorationDto object, {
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
    required RecordRestorationDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        case r'reasons':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reasons = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RecordRestorationDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RecordRestorationDtoBuilder();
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
