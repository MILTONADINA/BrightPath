//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'grant_resource_permission_dto.g.dart';

/// GrantResourcePermissionDto
///
/// Properties:
/// * [resourceId] - Target shared resource ID
/// * [accessLevel] - Access level granted
/// * [userId] - Grant to a specific user (else tenant-wide)
/// * [expiresAt] - Expiry timestamp (ISO 8601)
@BuiltValue()
abstract class GrantResourcePermissionDto
    implements
        Built<GrantResourcePermissionDto, GrantResourcePermissionDtoBuilder> {
  /// Target shared resource ID
  @BuiltValueField(wireName: r'resource_id')
  String get resourceId;

  /// Access level granted
  @BuiltValueField(wireName: r'access_level')
  GrantResourcePermissionDtoAccessLevelEnum get accessLevel;
  // enum accessLevelEnum {  view,  download,  edit,  admin,  };

  /// Grant to a specific user (else tenant-wide)
  @BuiltValueField(wireName: r'user_id')
  String? get userId;

  /// Expiry timestamp (ISO 8601)
  @BuiltValueField(wireName: r'expires_at')
  String? get expiresAt;

  GrantResourcePermissionDto._();

  factory GrantResourcePermissionDto([
    void updates(GrantResourcePermissionDtoBuilder b),
  ]) = _$GrantResourcePermissionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(GrantResourcePermissionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<GrantResourcePermissionDto> get serializer =>
      _$GrantResourcePermissionDtoSerializer();
}

class _$GrantResourcePermissionDtoSerializer
    implements PrimitiveSerializer<GrantResourcePermissionDto> {
  @override
  final Iterable<Type> types = const [
    GrantResourcePermissionDto,
    _$GrantResourcePermissionDto,
  ];

  @override
  final String wireName = r'GrantResourcePermissionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    GrantResourcePermissionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'resource_id';
    yield serializers.serialize(
      object.resourceId,
      specifiedType: const FullType(String),
    );
    yield r'access_level';
    yield serializers.serialize(
      object.accessLevel,
      specifiedType: const FullType(GrantResourcePermissionDtoAccessLevelEnum),
    );
    if (object.userId != null) {
      yield r'user_id';
      yield serializers.serialize(
        object.userId,
        specifiedType: const FullType(String),
      );
    }
    if (object.expiresAt != null) {
      yield r'expires_at';
      yield serializers.serialize(
        object.expiresAt,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    GrantResourcePermissionDto object, {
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
    required GrantResourcePermissionDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'resource_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.resourceId = valueDes;
          break;
        case r'access_level':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      GrantResourcePermissionDtoAccessLevelEnum,
                    ),
                  )
                  as GrantResourcePermissionDtoAccessLevelEnum;
          result.accessLevel = valueDes;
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
        case r'expires_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.expiresAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  GrantResourcePermissionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = GrantResourcePermissionDtoBuilder();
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

class GrantResourcePermissionDtoAccessLevelEnum extends EnumClass {
  /// Access level granted
  @BuiltValueEnumConst(wireName: r'view')
  static const GrantResourcePermissionDtoAccessLevelEnum view =
      _$grantResourcePermissionDtoAccessLevelEnum_view;

  /// Access level granted
  @BuiltValueEnumConst(wireName: r'download')
  static const GrantResourcePermissionDtoAccessLevelEnum download =
      _$grantResourcePermissionDtoAccessLevelEnum_download;

  /// Access level granted
  @BuiltValueEnumConst(wireName: r'edit')
  static const GrantResourcePermissionDtoAccessLevelEnum edit =
      _$grantResourcePermissionDtoAccessLevelEnum_edit;

  /// Access level granted
  @BuiltValueEnumConst(wireName: r'admin')
  static const GrantResourcePermissionDtoAccessLevelEnum admin =
      _$grantResourcePermissionDtoAccessLevelEnum_admin;

  static Serializer<GrantResourcePermissionDtoAccessLevelEnum> get serializer =>
      _$grantResourcePermissionDtoAccessLevelEnumSerializer;

  const GrantResourcePermissionDtoAccessLevelEnum._(String name) : super(name);

  static BuiltSet<GrantResourcePermissionDtoAccessLevelEnum> get values =>
      _$grantResourcePermissionDtoAccessLevelEnumValues;
  static GrantResourcePermissionDtoAccessLevelEnum valueOf(String name) =>
      _$grantResourcePermissionDtoAccessLevelEnumValueOf(name);
}
