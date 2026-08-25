//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'check_permission_dto.g.dart';

/// CheckPermissionDto
///
/// Properties:
/// * [userId] - User ID to check (defaults to current user)
/// * [action] - Action to check permission for
/// * [entityType] - Entity type for the permission check
/// * [entityId] - Entity ID for the permission check
@BuiltValue()
abstract class CheckPermissionDto
    implements Built<CheckPermissionDto, CheckPermissionDtoBuilder> {
  /// User ID to check (defaults to current user)
  @BuiltValueField(wireName: r'userId')
  String? get userId;

  /// Action to check permission for
  @BuiltValueField(wireName: r'action')
  String get action;

  /// Entity type for the permission check
  @BuiltValueField(wireName: r'entityType')
  String? get entityType;

  /// Entity ID for the permission check
  @BuiltValueField(wireName: r'entityId')
  String? get entityId;

  CheckPermissionDto._();

  factory CheckPermissionDto([void updates(CheckPermissionDtoBuilder b)]) =
      _$CheckPermissionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CheckPermissionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CheckPermissionDto> get serializer =>
      _$CheckPermissionDtoSerializer();
}

class _$CheckPermissionDtoSerializer
    implements PrimitiveSerializer<CheckPermissionDto> {
  @override
  final Iterable<Type> types = const [CheckPermissionDto, _$CheckPermissionDto];

  @override
  final String wireName = r'CheckPermissionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CheckPermissionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.userId != null) {
      yield r'userId';
      yield serializers.serialize(
        object.userId,
        specifiedType: const FullType(String),
      );
    }
    yield r'action';
    yield serializers.serialize(
      object.action,
      specifiedType: const FullType(String),
    );
    if (object.entityType != null) {
      yield r'entityType';
      yield serializers.serialize(
        object.entityType,
        specifiedType: const FullType(String),
      );
    }
    if (object.entityId != null) {
      yield r'entityId';
      yield serializers.serialize(
        object.entityId,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    CheckPermissionDto object, {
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
    required CheckPermissionDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'userId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.userId = valueDes;
          break;
        case r'action':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.action = valueDes;
          break;
        case r'entityType':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.entityType = valueDes;
          break;
        case r'entityId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.entityId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CheckPermissionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CheckPermissionDtoBuilder();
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
