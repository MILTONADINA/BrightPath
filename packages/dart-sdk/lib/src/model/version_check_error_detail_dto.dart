//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'version_check_error_detail_dto.g.dart';

/// VersionCheckErrorDetailDto
///
/// Properties:
/// * [code] - Machine-readable failure code: VALIDATION.FAILED (400), TOO_MANY_REQUESTS (429), INTERNAL_SERVER_ERROR (500) or SERVICE_UNAVAILABLE (503)
/// * [message] - Human-readable failure message; Validation failed for a 400
/// * [errors] - Present on a 400 only: per-field validation failures, e.g. { fields: [{ field, constraints }] }. Absent on 429, 500 and 503.
@BuiltValue()
abstract class VersionCheckErrorDetailDto
    implements
        Built<VersionCheckErrorDetailDto, VersionCheckErrorDetailDtoBuilder> {
  /// Machine-readable failure code: VALIDATION.FAILED (400), TOO_MANY_REQUESTS (429), INTERNAL_SERVER_ERROR (500) or SERVICE_UNAVAILABLE (503)
  @BuiltValueField(wireName: r'code')
  String get code;

  /// Human-readable failure message; Validation failed for a 400
  @BuiltValueField(wireName: r'message')
  String get message;

  /// Present on a 400 only: per-field validation failures, e.g. { fields: [{ field, constraints }] }. Absent on 429, 500 and 503.
  @BuiltValueField(wireName: r'errors')
  JsonObject? get errors;

  VersionCheckErrorDetailDto._();

  factory VersionCheckErrorDetailDto([
    void updates(VersionCheckErrorDetailDtoBuilder b),
  ]) = _$VersionCheckErrorDetailDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(VersionCheckErrorDetailDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<VersionCheckErrorDetailDto> get serializer =>
      _$VersionCheckErrorDetailDtoSerializer();
}

class _$VersionCheckErrorDetailDtoSerializer
    implements PrimitiveSerializer<VersionCheckErrorDetailDto> {
  @override
  final Iterable<Type> types = const [
    VersionCheckErrorDetailDto,
    _$VersionCheckErrorDetailDto,
  ];

  @override
  final String wireName = r'VersionCheckErrorDetailDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    VersionCheckErrorDetailDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'code';
    yield serializers.serialize(
      object.code,
      specifiedType: const FullType(String),
    );
    yield r'message';
    yield serializers.serialize(
      object.message,
      specifiedType: const FullType(String),
    );
    if (object.errors != null) {
      yield r'errors';
      yield serializers.serialize(
        object.errors,
        specifiedType: const FullType(JsonObject),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    VersionCheckErrorDetailDto object, {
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
    required VersionCheckErrorDetailDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'code':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.code = valueDes;
          break;
        case r'message':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.message = valueDes;
          break;
        case r'errors':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(JsonObject),
          ) as JsonObject;
          result.errors = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  VersionCheckErrorDetailDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = VersionCheckErrorDetailDtoBuilder();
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
