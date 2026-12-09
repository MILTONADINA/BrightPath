//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'session_with_details_dto.g.dart';

/// SessionWithDetailsDto
///
/// Properties:
/// * [id]
/// * [userId]
/// * [ipAddress]
/// * [userAgent]
/// * [deviceType]
/// * [location]
/// * [isCurrent]
/// * [createdAt]
/// * [lastActiveAt]
/// * [expiresAt]
/// * [userName]
/// * [userEmail]
/// * [tenantName]
@BuiltValue()
abstract class SessionWithDetailsDto
    implements Built<SessionWithDetailsDto, SessionWithDetailsDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'user_id')
  String get userId;

  @BuiltValueField(wireName: r'ip_address')
  String get ipAddress;

  @BuiltValueField(wireName: r'user_agent')
  String get userAgent;

  @BuiltValueField(wireName: r'device_type')
  SessionWithDetailsDtoDeviceTypeEnum get deviceType;
  // enum deviceTypeEnum {  desktop,  mobile,  tablet,  unknown,  };

  @BuiltValueField(wireName: r'location')
  String? get location;

  @BuiltValueField(wireName: r'is_current')
  bool get isCurrent;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  @BuiltValueField(wireName: r'last_active_at')
  DateTime get lastActiveAt;

  @BuiltValueField(wireName: r'expires_at')
  DateTime get expiresAt;

  @BuiltValueField(wireName: r'user_name')
  String? get userName;

  @BuiltValueField(wireName: r'user_email')
  String? get userEmail;

  @BuiltValueField(wireName: r'tenant_name')
  String? get tenantName;

  SessionWithDetailsDto._();

  factory SessionWithDetailsDto([
    void updates(SessionWithDetailsDtoBuilder b),
  ]) = _$SessionWithDetailsDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SessionWithDetailsDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SessionWithDetailsDto> get serializer =>
      _$SessionWithDetailsDtoSerializer();
}

class _$SessionWithDetailsDtoSerializer
    implements PrimitiveSerializer<SessionWithDetailsDto> {
  @override
  final Iterable<Type> types = const [
    SessionWithDetailsDto,
    _$SessionWithDetailsDto,
  ];

  @override
  final String wireName = r'SessionWithDetailsDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SessionWithDetailsDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'user_id';
    yield serializers.serialize(
      object.userId,
      specifiedType: const FullType(String),
    );
    yield r'ip_address';
    yield serializers.serialize(
      object.ipAddress,
      specifiedType: const FullType(String),
    );
    yield r'user_agent';
    yield serializers.serialize(
      object.userAgent,
      specifiedType: const FullType(String),
    );
    yield r'device_type';
    yield serializers.serialize(
      object.deviceType,
      specifiedType: const FullType(SessionWithDetailsDtoDeviceTypeEnum),
    );
    if (object.location != null) {
      yield r'location';
      yield serializers.serialize(
        object.location,
        specifiedType: const FullType(String),
      );
    }
    yield r'is_current';
    yield serializers.serialize(
      object.isCurrent,
      specifiedType: const FullType(bool),
    );
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'last_active_at';
    yield serializers.serialize(
      object.lastActiveAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'expires_at';
    yield serializers.serialize(
      object.expiresAt,
      specifiedType: const FullType(DateTime),
    );
    if (object.userName != null) {
      yield r'user_name';
      yield serializers.serialize(
        object.userName,
        specifiedType: const FullType(String),
      );
    }
    if (object.userEmail != null) {
      yield r'user_email';
      yield serializers.serialize(
        object.userEmail,
        specifiedType: const FullType(String),
      );
    }
    if (object.tenantName != null) {
      yield r'tenant_name';
      yield serializers.serialize(
        object.tenantName,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    SessionWithDetailsDto object, {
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
    required SessionWithDetailsDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.id = valueDes;
          break;
        case r'user_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.userId = valueDes;
          break;
        case r'ip_address':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.ipAddress = valueDes;
          break;
        case r'user_agent':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.userAgent = valueDes;
          break;
        case r'device_type':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      SessionWithDetailsDtoDeviceTypeEnum,
                    ),
                  )
                  as SessionWithDetailsDtoDeviceTypeEnum;
          result.deviceType = valueDes;
          break;
        case r'location':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.location = valueDes;
          break;
        case r'is_current':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.isCurrent = valueDes;
          break;
        case r'created_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.createdAt = valueDes;
          break;
        case r'last_active_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.lastActiveAt = valueDes;
          break;
        case r'expires_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.expiresAt = valueDes;
          break;
        case r'user_name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.userName = valueDes;
          break;
        case r'user_email':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.userEmail = valueDes;
          break;
        case r'tenant_name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.tenantName = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  SessionWithDetailsDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SessionWithDetailsDtoBuilder();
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

class SessionWithDetailsDtoDeviceTypeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'desktop')
  static const SessionWithDetailsDtoDeviceTypeEnum desktop =
      _$sessionWithDetailsDtoDeviceTypeEnum_desktop;
  @BuiltValueEnumConst(wireName: r'mobile')
  static const SessionWithDetailsDtoDeviceTypeEnum mobile =
      _$sessionWithDetailsDtoDeviceTypeEnum_mobile;
  @BuiltValueEnumConst(wireName: r'tablet')
  static const SessionWithDetailsDtoDeviceTypeEnum tablet =
      _$sessionWithDetailsDtoDeviceTypeEnum_tablet;
  @BuiltValueEnumConst(wireName: r'unknown')
  static const SessionWithDetailsDtoDeviceTypeEnum unknown =
      _$sessionWithDetailsDtoDeviceTypeEnum_unknown;

  static Serializer<SessionWithDetailsDtoDeviceTypeEnum> get serializer =>
      _$sessionWithDetailsDtoDeviceTypeEnumSerializer;

  const SessionWithDetailsDtoDeviceTypeEnum._(String name) : super(name);

  static BuiltSet<SessionWithDetailsDtoDeviceTypeEnum> get values =>
      _$sessionWithDetailsDtoDeviceTypeEnumValues;
  static SessionWithDetailsDtoDeviceTypeEnum valueOf(String name) =>
      _$sessionWithDetailsDtoDeviceTypeEnumValueOf(name);
}
