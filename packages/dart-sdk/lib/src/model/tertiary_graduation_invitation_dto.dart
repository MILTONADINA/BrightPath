//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tertiary_graduation_invitation_dto.g.dart';

/// TertiaryGraduationInvitationDto
///
/// Properties:
/// * [id]
/// * [awardId]
/// * [purpose]
/// * [recipientKind]
/// * [channel]
/// * [state]
/// * [expiresAt]
/// * [stateChangedAt]
@BuiltValue()
abstract class TertiaryGraduationInvitationDto
    implements
        Built<
          TertiaryGraduationInvitationDto,
          TertiaryGraduationInvitationDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'award_id')
  String get awardId;

  @BuiltValueField(wireName: r'purpose')
  String get purpose;

  @BuiltValueField(wireName: r'recipient_kind')
  String get recipientKind;

  @BuiltValueField(wireName: r'channel')
  String get channel;

  @BuiltValueField(wireName: r'state')
  TertiaryGraduationInvitationDtoStateEnum get state;
  // enum stateEnum {  QUEUED,  DISPATCHED,  WITHDRAWN,  DECLINED,  EXPIRED,  };

  @BuiltValueField(wireName: r'expires_at')
  DateTime get expiresAt;

  @BuiltValueField(wireName: r'state_changed_at')
  DateTime get stateChangedAt;

  TertiaryGraduationInvitationDto._();

  factory TertiaryGraduationInvitationDto([
    void updates(TertiaryGraduationInvitationDtoBuilder b),
  ]) = _$TertiaryGraduationInvitationDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TertiaryGraduationInvitationDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TertiaryGraduationInvitationDto> get serializer =>
      _$TertiaryGraduationInvitationDtoSerializer();
}

class _$TertiaryGraduationInvitationDtoSerializer
    implements PrimitiveSerializer<TertiaryGraduationInvitationDto> {
  @override
  final Iterable<Type> types = const [
    TertiaryGraduationInvitationDto,
    _$TertiaryGraduationInvitationDto,
  ];

  @override
  final String wireName = r'TertiaryGraduationInvitationDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TertiaryGraduationInvitationDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'award_id';
    yield serializers.serialize(
      object.awardId,
      specifiedType: const FullType(String),
    );
    yield r'purpose';
    yield serializers.serialize(
      object.purpose,
      specifiedType: const FullType(String),
    );
    yield r'recipient_kind';
    yield serializers.serialize(
      object.recipientKind,
      specifiedType: const FullType(String),
    );
    yield r'channel';
    yield serializers.serialize(
      object.channel,
      specifiedType: const FullType(String),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(TertiaryGraduationInvitationDtoStateEnum),
    );
    yield r'expires_at';
    yield serializers.serialize(
      object.expiresAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'state_changed_at';
    yield serializers.serialize(
      object.stateChangedAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TertiaryGraduationInvitationDto object, {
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
    required TertiaryGraduationInvitationDtoBuilder result,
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
        case r'award_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.awardId = valueDes;
          break;
        case r'purpose':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.purpose = valueDes;
          break;
        case r'recipient_kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.recipientKind = valueDes;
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
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      TertiaryGraduationInvitationDtoStateEnum,
                    ),
                  )
                  as TertiaryGraduationInvitationDtoStateEnum;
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
        case r'state_changed_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.stateChangedAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TertiaryGraduationInvitationDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TertiaryGraduationInvitationDtoBuilder();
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

class TertiaryGraduationInvitationDtoStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'QUEUED')
  static const TertiaryGraduationInvitationDtoStateEnum QUEUED =
      _$tertiaryGraduationInvitationDtoStateEnum_QUEUED;
  @BuiltValueEnumConst(wireName: r'DISPATCHED')
  static const TertiaryGraduationInvitationDtoStateEnum DISPATCHED =
      _$tertiaryGraduationInvitationDtoStateEnum_DISPATCHED;
  @BuiltValueEnumConst(wireName: r'WITHDRAWN')
  static const TertiaryGraduationInvitationDtoStateEnum WITHDRAWN =
      _$tertiaryGraduationInvitationDtoStateEnum_WITHDRAWN;
  @BuiltValueEnumConst(wireName: r'DECLINED')
  static const TertiaryGraduationInvitationDtoStateEnum DECLINED =
      _$tertiaryGraduationInvitationDtoStateEnum_DECLINED;
  @BuiltValueEnumConst(wireName: r'EXPIRED')
  static const TertiaryGraduationInvitationDtoStateEnum EXPIRED =
      _$tertiaryGraduationInvitationDtoStateEnum_EXPIRED;

  static Serializer<TertiaryGraduationInvitationDtoStateEnum> get serializer =>
      _$tertiaryGraduationInvitationDtoStateEnumSerializer;

  const TertiaryGraduationInvitationDtoStateEnum._(String name) : super(name);

  static BuiltSet<TertiaryGraduationInvitationDtoStateEnum> get values =>
      _$tertiaryGraduationInvitationDtoStateEnumValues;
  static TertiaryGraduationInvitationDtoStateEnum valueOf(String name) =>
      _$tertiaryGraduationInvitationDtoStateEnumValueOf(name);
}
