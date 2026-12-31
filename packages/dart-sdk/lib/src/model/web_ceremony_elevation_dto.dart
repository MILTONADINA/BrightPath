//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'web_ceremony_elevation_dto.g.dart';

/// WebCeremonyElevationDto
///
/// Properties:
/// * [purpose]
/// * [expiresAt] - End of the 15-minute window.
/// * [csrfToken] - Present only when this call rotated the session handle: the session-bound CSRF value for the new handle, to send as X-BP-CSRF on every later unsafe request. The previous value is refused.
@BuiltValue()
abstract class WebCeremonyElevationDto
    implements Built<WebCeremonyElevationDto, WebCeremonyElevationDtoBuilder> {
  @BuiltValueField(wireName: r'purpose')
  WebCeremonyElevationDtoPurposeEnum get purpose;
  // enum purposeEnum {  ROLE_GRANT,  FACTOR_CHANGE,  TENANT_LIFECYCLE,  SCHOOL_DUTY,  PLATFORM_ROLE_GRANT,  PLATFORM_TENANT_LIFECYCLE,  PLATFORM_RELEASE_CONTROL,  };

  /// End of the 15-minute window.
  @BuiltValueField(wireName: r'expires_at')
  DateTime get expiresAt;

  /// Present only when this call rotated the session handle: the session-bound CSRF value for the new handle, to send as X-BP-CSRF on every later unsafe request. The previous value is refused.
  @BuiltValueField(wireName: r'csrfToken')
  String? get csrfToken;

  WebCeremonyElevationDto._();

  factory WebCeremonyElevationDto(
          [void updates(WebCeremonyElevationDtoBuilder b)]) =
      _$WebCeremonyElevationDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(WebCeremonyElevationDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<WebCeremonyElevationDto> get serializer =>
      _$WebCeremonyElevationDtoSerializer();
}

class _$WebCeremonyElevationDtoSerializer
    implements PrimitiveSerializer<WebCeremonyElevationDto> {
  @override
  final Iterable<Type> types = const [
    WebCeremonyElevationDto,
    _$WebCeremonyElevationDto
  ];

  @override
  final String wireName = r'WebCeremonyElevationDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    WebCeremonyElevationDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'purpose';
    yield serializers.serialize(
      object.purpose,
      specifiedType: const FullType(WebCeremonyElevationDtoPurposeEnum),
    );
    yield r'expires_at';
    yield serializers.serialize(
      object.expiresAt,
      specifiedType: const FullType(DateTime),
    );
    if (object.csrfToken != null) {
      yield r'csrfToken';
      yield serializers.serialize(
        object.csrfToken,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    WebCeremonyElevationDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(serializers, object,
            specifiedType: specifiedType)
        .toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required WebCeremonyElevationDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'purpose':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(WebCeremonyElevationDtoPurposeEnum),
          ) as WebCeremonyElevationDtoPurposeEnum;
          result.purpose = valueDes;
          break;
        case r'expires_at':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.expiresAt = valueDes;
          break;
        case r'csrfToken':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.csrfToken = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  WebCeremonyElevationDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = WebCeremonyElevationDtoBuilder();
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

class WebCeremonyElevationDtoPurposeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'ROLE_GRANT')
  static const WebCeremonyElevationDtoPurposeEnum ROLE_GRANT =
      _$webCeremonyElevationDtoPurposeEnum_ROLE_GRANT;
  @BuiltValueEnumConst(wireName: r'FACTOR_CHANGE')
  static const WebCeremonyElevationDtoPurposeEnum FACTOR_CHANGE =
      _$webCeremonyElevationDtoPurposeEnum_FACTOR_CHANGE;
  @BuiltValueEnumConst(wireName: r'TENANT_LIFECYCLE')
  static const WebCeremonyElevationDtoPurposeEnum TENANT_LIFECYCLE =
      _$webCeremonyElevationDtoPurposeEnum_TENANT_LIFECYCLE;
  @BuiltValueEnumConst(wireName: r'SCHOOL_DUTY')
  static const WebCeremonyElevationDtoPurposeEnum SCHOOL_DUTY =
      _$webCeremonyElevationDtoPurposeEnum_SCHOOL_DUTY;
  @BuiltValueEnumConst(wireName: r'PLATFORM_ROLE_GRANT')
  static const WebCeremonyElevationDtoPurposeEnum PLATFORM_ROLE_GRANT =
      _$webCeremonyElevationDtoPurposeEnum_PLATFORM_ROLE_GRANT;
  @BuiltValueEnumConst(wireName: r'PLATFORM_TENANT_LIFECYCLE')
  static const WebCeremonyElevationDtoPurposeEnum PLATFORM_TENANT_LIFECYCLE =
      _$webCeremonyElevationDtoPurposeEnum_PLATFORM_TENANT_LIFECYCLE;
  @BuiltValueEnumConst(wireName: r'PLATFORM_RELEASE_CONTROL')
  static const WebCeremonyElevationDtoPurposeEnum PLATFORM_RELEASE_CONTROL =
      _$webCeremonyElevationDtoPurposeEnum_PLATFORM_RELEASE_CONTROL;

  static Serializer<WebCeremonyElevationDtoPurposeEnum> get serializer =>
      _$webCeremonyElevationDtoPurposeEnumSerializer;

  const WebCeremonyElevationDtoPurposeEnum._(String name) : super(name);

  static BuiltSet<WebCeremonyElevationDtoPurposeEnum> get values =>
      _$webCeremonyElevationDtoPurposeEnumValues;
  static WebCeremonyElevationDtoPurposeEnum valueOf(String name) =>
      _$webCeremonyElevationDtoPurposeEnumValueOf(name);
}
