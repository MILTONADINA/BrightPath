//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_onboard_invitation_result_dto.g.dart';

/// AlumniOnboardInvitationResultDto
///
/// Properties:
/// * [id]
/// * [state]
/// * [expiresAt]
@BuiltValue()
abstract class AlumniOnboardInvitationResultDto
    implements
        Built<
          AlumniOnboardInvitationResultDto,
          AlumniOnboardInvitationResultDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'state')
  AlumniOnboardInvitationResultDtoStateEnum get state;
  // enum stateEnum {  ISSUED,  };

  @BuiltValueField(wireName: r'expires_at')
  DateTime get expiresAt;

  AlumniOnboardInvitationResultDto._();

  factory AlumniOnboardInvitationResultDto([
    void updates(AlumniOnboardInvitationResultDtoBuilder b),
  ]) = _$AlumniOnboardInvitationResultDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AlumniOnboardInvitationResultDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniOnboardInvitationResultDto> get serializer =>
      _$AlumniOnboardInvitationResultDtoSerializer();
}

class _$AlumniOnboardInvitationResultDtoSerializer
    implements PrimitiveSerializer<AlumniOnboardInvitationResultDto> {
  @override
  final Iterable<Type> types = const [
    AlumniOnboardInvitationResultDto,
    _$AlumniOnboardInvitationResultDto,
  ];

  @override
  final String wireName = r'AlumniOnboardInvitationResultDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniOnboardInvitationResultDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(AlumniOnboardInvitationResultDtoStateEnum),
    );
    yield r'expires_at';
    yield serializers.serialize(
      object.expiresAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AlumniOnboardInvitationResultDto object, {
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
    required AlumniOnboardInvitationResultDtoBuilder result,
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
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      AlumniOnboardInvitationResultDtoStateEnum,
                    ),
                  )
                  as AlumniOnboardInvitationResultDtoStateEnum;
          result.state = valueDes;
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AlumniOnboardInvitationResultDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniOnboardInvitationResultDtoBuilder();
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

class AlumniOnboardInvitationResultDtoStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'ISSUED')
  static const AlumniOnboardInvitationResultDtoStateEnum ISSUED =
      _$alumniOnboardInvitationResultDtoStateEnum_ISSUED;

  static Serializer<AlumniOnboardInvitationResultDtoStateEnum> get serializer =>
      _$alumniOnboardInvitationResultDtoStateEnumSerializer;

  const AlumniOnboardInvitationResultDtoStateEnum._(String name) : super(name);

  static BuiltSet<AlumniOnboardInvitationResultDtoStateEnum> get values =>
      _$alumniOnboardInvitationResultDtoStateEnumValues;
  static AlumniOnboardInvitationResultDtoStateEnum valueOf(String name) =>
      _$alumniOnboardInvitationResultDtoStateEnumValueOf(name);
}
