//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'file_fine_appeal_dto.g.dart';

/// FileFineAppealDto
///
/// Properties:
/// * [reason] - Reason for the dispute
/// * [intentId] - Client intent ID (FR-003)
@BuiltValue()
abstract class FileFineAppealDto
    implements Built<FileFineAppealDto, FileFineAppealDtoBuilder> {
  /// Reason for the dispute
  @BuiltValueField(wireName: r'reason')
  String get reason;

  /// Client intent ID (FR-003)
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  FileFineAppealDto._();

  factory FileFineAppealDto([void updates(FileFineAppealDtoBuilder b)]) =
      _$FileFineAppealDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(FileFineAppealDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<FileFineAppealDto> get serializer =>
      _$FileFineAppealDtoSerializer();
}

class _$FileFineAppealDtoSerializer
    implements PrimitiveSerializer<FileFineAppealDto> {
  @override
  final Iterable<Type> types = const [FileFineAppealDto, _$FileFineAppealDto];

  @override
  final String wireName = r'FileFineAppealDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    FileFineAppealDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    FileFineAppealDto object, {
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
    required FileFineAppealDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reason = valueDes;
          break;
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  FileFineAppealDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = FileFineAppealDtoBuilder();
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
