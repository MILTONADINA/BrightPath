//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'accept_invitation_response_dto.g.dart';

/// AcceptInvitationResponseDto
///
/// Properties:
/// * [success]
/// * [error] - Reason the invitation could not be accepted
@BuiltValue()
abstract class AcceptInvitationResponseDto
    implements
        Built<AcceptInvitationResponseDto, AcceptInvitationResponseDtoBuilder> {
  @BuiltValueField(wireName: r'success')
  bool get success;

  /// Reason the invitation could not be accepted
  @BuiltValueField(wireName: r'error')
  String? get error;

  AcceptInvitationResponseDto._();

  factory AcceptInvitationResponseDto([
    void updates(AcceptInvitationResponseDtoBuilder b),
  ]) = _$AcceptInvitationResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AcceptInvitationResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AcceptInvitationResponseDto> get serializer =>
      _$AcceptInvitationResponseDtoSerializer();
}

class _$AcceptInvitationResponseDtoSerializer
    implements PrimitiveSerializer<AcceptInvitationResponseDto> {
  @override
  final Iterable<Type> types = const [
    AcceptInvitationResponseDto,
    _$AcceptInvitationResponseDto,
  ];

  @override
  final String wireName = r'AcceptInvitationResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AcceptInvitationResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'success';
    yield serializers.serialize(
      object.success,
      specifiedType: const FullType(bool),
    );
    if (object.error != null) {
      yield r'error';
      yield serializers.serialize(
        object.error,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    AcceptInvitationResponseDto object, {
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
    required AcceptInvitationResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'success':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.success = valueDes;
          break;
        case r'error':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.error = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AcceptInvitationResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AcceptInvitationResponseDtoBuilder();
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
