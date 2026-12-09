//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'identity_contact_change_view_dto.g.dart';

/// IdentityContactChangeViewDto
///
/// Properties:
/// * [id]
/// * [state]
/// * [channel]
/// * [oldProofMethod]
/// * [awaitingSecondAdministrator] - Operator evidence recorded; a second administrator must confirm
/// * [expiresAt]
/// * [version]
@BuiltValue()
abstract class IdentityContactChangeViewDto
    implements
        Built<
          IdentityContactChangeViewDto,
          IdentityContactChangeViewDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'state')
  IdentityContactChangeViewDtoStateEnum get state;
  // enum stateEnum {  open,  old_proven,  new_proven,  completed,  disputed,  cancelled,  expired,  };

  @BuiltValueField(wireName: r'channel')
  IdentityContactChangeViewDtoChannelEnum get channel;
  // enum channelEnum {  email,  phone,  };

  @BuiltValueField(wireName: r'old_proof_method')
  IdentityContactChangeViewDtoOldProofMethodEnum get oldProofMethod;
  // enum oldProofMethodEnum {  code,  operator_assisted,  };

  /// Operator evidence recorded; a second administrator must confirm
  @BuiltValueField(wireName: r'awaiting_second_administrator')
  bool get awaitingSecondAdministrator;

  @BuiltValueField(wireName: r'expires_at')
  DateTime get expiresAt;

  @BuiltValueField(wireName: r'version')
  num get version;

  IdentityContactChangeViewDto._();

  factory IdentityContactChangeViewDto([
    void updates(IdentityContactChangeViewDtoBuilder b),
  ]) = _$IdentityContactChangeViewDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(IdentityContactChangeViewDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<IdentityContactChangeViewDto> get serializer =>
      _$IdentityContactChangeViewDtoSerializer();
}

class _$IdentityContactChangeViewDtoSerializer
    implements PrimitiveSerializer<IdentityContactChangeViewDto> {
  @override
  final Iterable<Type> types = const [
    IdentityContactChangeViewDto,
    _$IdentityContactChangeViewDto,
  ];

  @override
  final String wireName = r'IdentityContactChangeViewDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    IdentityContactChangeViewDto object, {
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
      specifiedType: const FullType(IdentityContactChangeViewDtoStateEnum),
    );
    yield r'channel';
    yield serializers.serialize(
      object.channel,
      specifiedType: const FullType(IdentityContactChangeViewDtoChannelEnum),
    );
    yield r'old_proof_method';
    yield serializers.serialize(
      object.oldProofMethod,
      specifiedType: const FullType(
        IdentityContactChangeViewDtoOldProofMethodEnum,
      ),
    );
    yield r'awaiting_second_administrator';
    yield serializers.serialize(
      object.awaitingSecondAdministrator,
      specifiedType: const FullType(bool),
    );
    yield r'expires_at';
    yield serializers.serialize(
      object.expiresAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    IdentityContactChangeViewDto object, {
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
    required IdentityContactChangeViewDtoBuilder result,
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
                      IdentityContactChangeViewDtoStateEnum,
                    ),
                  )
                  as IdentityContactChangeViewDtoStateEnum;
          result.state = valueDes;
          break;
        case r'channel':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      IdentityContactChangeViewDtoChannelEnum,
                    ),
                  )
                  as IdentityContactChangeViewDtoChannelEnum;
          result.channel = valueDes;
          break;
        case r'old_proof_method':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      IdentityContactChangeViewDtoOldProofMethodEnum,
                    ),
                  )
                  as IdentityContactChangeViewDtoOldProofMethodEnum;
          result.oldProofMethod = valueDes;
          break;
        case r'awaiting_second_administrator':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.awaitingSecondAdministrator = valueDes;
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
        case r'version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.version = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  IdentityContactChangeViewDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = IdentityContactChangeViewDtoBuilder();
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

class IdentityContactChangeViewDtoStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'open')
  static const IdentityContactChangeViewDtoStateEnum open =
      _$identityContactChangeViewDtoStateEnum_open;
  @BuiltValueEnumConst(wireName: r'old_proven')
  static const IdentityContactChangeViewDtoStateEnum oldProven =
      _$identityContactChangeViewDtoStateEnum_oldProven;
  @BuiltValueEnumConst(wireName: r'new_proven')
  static const IdentityContactChangeViewDtoStateEnum newProven =
      _$identityContactChangeViewDtoStateEnum_newProven;
  @BuiltValueEnumConst(wireName: r'completed')
  static const IdentityContactChangeViewDtoStateEnum completed =
      _$identityContactChangeViewDtoStateEnum_completed;
  @BuiltValueEnumConst(wireName: r'disputed')
  static const IdentityContactChangeViewDtoStateEnum disputed =
      _$identityContactChangeViewDtoStateEnum_disputed;
  @BuiltValueEnumConst(wireName: r'cancelled')
  static const IdentityContactChangeViewDtoStateEnum cancelled =
      _$identityContactChangeViewDtoStateEnum_cancelled;
  @BuiltValueEnumConst(wireName: r'expired')
  static const IdentityContactChangeViewDtoStateEnum expired =
      _$identityContactChangeViewDtoStateEnum_expired;

  static Serializer<IdentityContactChangeViewDtoStateEnum> get serializer =>
      _$identityContactChangeViewDtoStateEnumSerializer;

  const IdentityContactChangeViewDtoStateEnum._(String name) : super(name);

  static BuiltSet<IdentityContactChangeViewDtoStateEnum> get values =>
      _$identityContactChangeViewDtoStateEnumValues;
  static IdentityContactChangeViewDtoStateEnum valueOf(String name) =>
      _$identityContactChangeViewDtoStateEnumValueOf(name);
}

class IdentityContactChangeViewDtoChannelEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'email')
  static const IdentityContactChangeViewDtoChannelEnum email =
      _$identityContactChangeViewDtoChannelEnum_email;
  @BuiltValueEnumConst(wireName: r'phone')
  static const IdentityContactChangeViewDtoChannelEnum phone =
      _$identityContactChangeViewDtoChannelEnum_phone;

  static Serializer<IdentityContactChangeViewDtoChannelEnum> get serializer =>
      _$identityContactChangeViewDtoChannelEnumSerializer;

  const IdentityContactChangeViewDtoChannelEnum._(String name) : super(name);

  static BuiltSet<IdentityContactChangeViewDtoChannelEnum> get values =>
      _$identityContactChangeViewDtoChannelEnumValues;
  static IdentityContactChangeViewDtoChannelEnum valueOf(String name) =>
      _$identityContactChangeViewDtoChannelEnumValueOf(name);
}

class IdentityContactChangeViewDtoOldProofMethodEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'code')
  static const IdentityContactChangeViewDtoOldProofMethodEnum code =
      _$identityContactChangeViewDtoOldProofMethodEnum_code;
  @BuiltValueEnumConst(wireName: r'operator_assisted')
  static const IdentityContactChangeViewDtoOldProofMethodEnum operatorAssisted =
      _$identityContactChangeViewDtoOldProofMethodEnum_operatorAssisted;

  static Serializer<IdentityContactChangeViewDtoOldProofMethodEnum>
  get serializer => _$identityContactChangeViewDtoOldProofMethodEnumSerializer;

  const IdentityContactChangeViewDtoOldProofMethodEnum._(String name)
    : super(name);

  static BuiltSet<IdentityContactChangeViewDtoOldProofMethodEnum> get values =>
      _$identityContactChangeViewDtoOldProofMethodEnumValues;
  static IdentityContactChangeViewDtoOldProofMethodEnum valueOf(String name) =>
      _$identityContactChangeViewDtoOldProofMethodEnumValueOf(name);
}
