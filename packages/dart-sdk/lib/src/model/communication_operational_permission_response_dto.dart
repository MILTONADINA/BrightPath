//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'communication_operational_permission_response_dto.g.dart';

/// CommunicationOperationalPermissionResponseDto
///
/// Properties:
/// * [role]
/// * [channel]
/// * [canSend]
/// * [canBroadcast]
/// * [requiresApproval]
@BuiltValue()
abstract class CommunicationOperationalPermissionResponseDto
    implements
        Built<
          CommunicationOperationalPermissionResponseDto,
          CommunicationOperationalPermissionResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'role')
  String get role;

  @BuiltValueField(wireName: r'channel')
  String get channel;

  @BuiltValueField(wireName: r'can_send')
  bool get canSend;

  @BuiltValueField(wireName: r'can_broadcast')
  bool get canBroadcast;

  @BuiltValueField(wireName: r'requires_approval')
  bool get requiresApproval;

  CommunicationOperationalPermissionResponseDto._();

  factory CommunicationOperationalPermissionResponseDto([
    void updates(CommunicationOperationalPermissionResponseDtoBuilder b),
  ]) = _$CommunicationOperationalPermissionResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
    CommunicationOperationalPermissionResponseDtoBuilder b,
  ) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CommunicationOperationalPermissionResponseDto>
  get serializer => _$CommunicationOperationalPermissionResponseDtoSerializer();
}

class _$CommunicationOperationalPermissionResponseDtoSerializer
    implements
        PrimitiveSerializer<CommunicationOperationalPermissionResponseDto> {
  @override
  final Iterable<Type> types = const [
    CommunicationOperationalPermissionResponseDto,
    _$CommunicationOperationalPermissionResponseDto,
  ];

  @override
  final String wireName = r'CommunicationOperationalPermissionResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CommunicationOperationalPermissionResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'role';
    yield serializers.serialize(
      object.role,
      specifiedType: const FullType(String),
    );
    yield r'channel';
    yield serializers.serialize(
      object.channel,
      specifiedType: const FullType(String),
    );
    yield r'can_send';
    yield serializers.serialize(
      object.canSend,
      specifiedType: const FullType(bool),
    );
    yield r'can_broadcast';
    yield serializers.serialize(
      object.canBroadcast,
      specifiedType: const FullType(bool),
    );
    yield r'requires_approval';
    yield serializers.serialize(
      object.requiresApproval,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CommunicationOperationalPermissionResponseDto object, {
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
    required CommunicationOperationalPermissionResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'role':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.role = valueDes;
          break;
        case r'channel':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.channel = valueDes;
          break;
        case r'can_send':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.canSend = valueDes;
          break;
        case r'can_broadcast':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.canBroadcast = valueDes;
          break;
        case r'requires_approval':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.requiresApproval = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CommunicationOperationalPermissionResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CommunicationOperationalPermissionResponseDtoBuilder();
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
