//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'user_block_response_dto.g.dart';

/// UserBlockResponseDto
///
/// Properties:
/// * [id]
/// * [blockerId]
/// * [blockeeId]
/// * [state]
/// * [version]
/// * [updatedAt]
@BuiltValue()
abstract class UserBlockResponseDto
    implements Built<UserBlockResponseDto, UserBlockResponseDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'blocker_id')
  String get blockerId;

  @BuiltValueField(wireName: r'blockee_id')
  String get blockeeId;

  @BuiltValueField(wireName: r'state')
  UserBlockResponseDtoStateEnum get state;
  // enum stateEnum {  active,  lifted,  };

  @BuiltValueField(wireName: r'version')
  num get version;

  @BuiltValueField(wireName: r'updated_at')
  DateTime? get updatedAt;

  UserBlockResponseDto._();

  factory UserBlockResponseDto([void updates(UserBlockResponseDtoBuilder b)]) =
      _$UserBlockResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UserBlockResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UserBlockResponseDto> get serializer =>
      _$UserBlockResponseDtoSerializer();
}

class _$UserBlockResponseDtoSerializer
    implements PrimitiveSerializer<UserBlockResponseDto> {
  @override
  final Iterable<Type> types = const [
    UserBlockResponseDto,
    _$UserBlockResponseDto,
  ];

  @override
  final String wireName = r'UserBlockResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UserBlockResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'blocker_id';
    yield serializers.serialize(
      object.blockerId,
      specifiedType: const FullType(String),
    );
    yield r'blockee_id';
    yield serializers.serialize(
      object.blockeeId,
      specifiedType: const FullType(String),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(UserBlockResponseDtoStateEnum),
    );
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(num),
    );
    if (object.updatedAt != null) {
      yield r'updated_at';
      yield serializers.serialize(
        object.updatedAt,
        specifiedType: const FullType(DateTime),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    UserBlockResponseDto object, {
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
    required UserBlockResponseDtoBuilder result,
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
        case r'blocker_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.blockerId = valueDes;
          break;
        case r'blockee_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.blockeeId = valueDes;
          break;
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      UserBlockResponseDtoStateEnum,
                    ),
                  )
                  as UserBlockResponseDtoStateEnum;
          result.state = valueDes;
          break;
        case r'version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.version = valueDes;
          break;
        case r'updated_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.updatedAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  UserBlockResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UserBlockResponseDtoBuilder();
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

class UserBlockResponseDtoStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'active')
  static const UserBlockResponseDtoStateEnum active =
      _$userBlockResponseDtoStateEnum_active;
  @BuiltValueEnumConst(wireName: r'lifted')
  static const UserBlockResponseDtoStateEnum lifted =
      _$userBlockResponseDtoStateEnum_lifted;

  static Serializer<UserBlockResponseDtoStateEnum> get serializer =>
      _$userBlockResponseDtoStateEnumSerializer;

  const UserBlockResponseDtoStateEnum._(String name) : super(name);

  static BuiltSet<UserBlockResponseDtoStateEnum> get values =>
      _$userBlockResponseDtoStateEnumValues;
  static UserBlockResponseDtoStateEnum valueOf(String name) =>
      _$userBlockResponseDtoStateEnumValueOf(name);
}
