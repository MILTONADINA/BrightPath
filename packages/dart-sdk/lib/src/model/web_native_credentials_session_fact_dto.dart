//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/web_native_credentials_device_class.dart';
import 'package:brightpath_api/src/model/web_native_credentials_surface.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'web_native_credentials_session_fact_dto.g.dart';

/// WebNativeCredentialsSessionFactDto
///
/// Properties:
/// * [ref] - Opaque revoke reference (useless to any other principal).
/// * [surface]
/// * [deviceClass]
/// * [startedHour] - UTC hour the session started (minutes zeroed).
/// * [lastActiveHour] - UTC hour of last observed activity (minutes zeroed).
/// * [current] - True for the session making this request.
@BuiltValue()
abstract class WebNativeCredentialsSessionFactDto
    implements
        Built<
          WebNativeCredentialsSessionFactDto,
          WebNativeCredentialsSessionFactDtoBuilder
        > {
  /// Opaque revoke reference (useless to any other principal).
  @BuiltValueField(wireName: r'ref')
  String get ref;

  @BuiltValueField(wireName: r'surface')
  WebNativeCredentialsSurface get surface;
  // enum surfaceEnum {  PORTAL,  DEVICE,  };

  @BuiltValueField(wireName: r'deviceClass')
  WebNativeCredentialsDeviceClass get deviceClass;
  // enum deviceClassEnum {  DESKTOP,  MOBILE,  TABLET,  UNKNOWN,  };

  /// UTC hour the session started (minutes zeroed).
  @BuiltValueField(wireName: r'startedHour')
  DateTime? get startedHour;

  /// UTC hour of last observed activity (minutes zeroed).
  @BuiltValueField(wireName: r'lastActiveHour')
  DateTime? get lastActiveHour;

  /// True for the session making this request.
  @BuiltValueField(wireName: r'current')
  bool get current;

  WebNativeCredentialsSessionFactDto._();

  factory WebNativeCredentialsSessionFactDto([
    void updates(WebNativeCredentialsSessionFactDtoBuilder b),
  ]) = _$WebNativeCredentialsSessionFactDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(WebNativeCredentialsSessionFactDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<WebNativeCredentialsSessionFactDto> get serializer =>
      _$WebNativeCredentialsSessionFactDtoSerializer();
}

class _$WebNativeCredentialsSessionFactDtoSerializer
    implements PrimitiveSerializer<WebNativeCredentialsSessionFactDto> {
  @override
  final Iterable<Type> types = const [
    WebNativeCredentialsSessionFactDto,
    _$WebNativeCredentialsSessionFactDto,
  ];

  @override
  final String wireName = r'WebNativeCredentialsSessionFactDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    WebNativeCredentialsSessionFactDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'ref';
    yield serializers.serialize(
      object.ref,
      specifiedType: const FullType(String),
    );
    yield r'surface';
    yield serializers.serialize(
      object.surface,
      specifiedType: const FullType(WebNativeCredentialsSurface),
    );
    yield r'deviceClass';
    yield serializers.serialize(
      object.deviceClass,
      specifiedType: const FullType(WebNativeCredentialsDeviceClass),
    );
    yield r'startedHour';
    yield object.startedHour == null
        ? null
        : serializers.serialize(
            object.startedHour,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'lastActiveHour';
    yield object.lastActiveHour == null
        ? null
        : serializers.serialize(
            object.lastActiveHour,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'current';
    yield serializers.serialize(
      object.current,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    WebNativeCredentialsSessionFactDto object, {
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
    required WebNativeCredentialsSessionFactDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.ref = valueDes;
          break;
        case r'surface':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(WebNativeCredentialsSurface),
                  )
                  as WebNativeCredentialsSurface;
          result.surface = valueDes;
          break;
        case r'deviceClass':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      WebNativeCredentialsDeviceClass,
                    ),
                  )
                  as WebNativeCredentialsDeviceClass;
          result.deviceClass = valueDes;
          break;
        case r'startedHour':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.startedHour = valueDes;
          break;
        case r'lastActiveHour':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.lastActiveHour = valueDes;
          break;
        case r'current':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.current = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  WebNativeCredentialsSessionFactDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = WebNativeCredentialsSessionFactDtoBuilder();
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
