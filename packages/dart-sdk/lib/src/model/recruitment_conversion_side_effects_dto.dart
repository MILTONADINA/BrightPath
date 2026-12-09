//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'recruitment_conversion_side_effects_dto.g.dart';

/// RecruitmentConversionSideEffectsDto
///
/// Properties:
/// * [roleGrants]
/// * [sessions]
/// * [accounts]
/// * [payees]
@BuiltValue()
abstract class RecruitmentConversionSideEffectsDto
    implements
        Built<
          RecruitmentConversionSideEffectsDto,
          RecruitmentConversionSideEffectsDtoBuilder
        > {
  @BuiltValueField(wireName: r'roleGrants')
  RecruitmentConversionSideEffectsDtoRoleGrantsEnum get roleGrants;
  // enum roleGrantsEnum {  0,  };

  @BuiltValueField(wireName: r'sessions')
  RecruitmentConversionSideEffectsDtoSessionsEnum get sessions;
  // enum sessionsEnum {  0,  };

  @BuiltValueField(wireName: r'accounts')
  RecruitmentConversionSideEffectsDtoAccountsEnum get accounts;
  // enum accountsEnum {  0,  };

  @BuiltValueField(wireName: r'payees')
  RecruitmentConversionSideEffectsDtoPayeesEnum get payees;
  // enum payeesEnum {  0,  };

  RecruitmentConversionSideEffectsDto._();

  factory RecruitmentConversionSideEffectsDto([
    void updates(RecruitmentConversionSideEffectsDtoBuilder b),
  ]) = _$RecruitmentConversionSideEffectsDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RecruitmentConversionSideEffectsDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RecruitmentConversionSideEffectsDto> get serializer =>
      _$RecruitmentConversionSideEffectsDtoSerializer();
}

class _$RecruitmentConversionSideEffectsDtoSerializer
    implements PrimitiveSerializer<RecruitmentConversionSideEffectsDto> {
  @override
  final Iterable<Type> types = const [
    RecruitmentConversionSideEffectsDto,
    _$RecruitmentConversionSideEffectsDto,
  ];

  @override
  final String wireName = r'RecruitmentConversionSideEffectsDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RecruitmentConversionSideEffectsDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'roleGrants';
    yield serializers.serialize(
      object.roleGrants,
      specifiedType: const FullType(
        RecruitmentConversionSideEffectsDtoRoleGrantsEnum,
      ),
    );
    yield r'sessions';
    yield serializers.serialize(
      object.sessions,
      specifiedType: const FullType(
        RecruitmentConversionSideEffectsDtoSessionsEnum,
      ),
    );
    yield r'accounts';
    yield serializers.serialize(
      object.accounts,
      specifiedType: const FullType(
        RecruitmentConversionSideEffectsDtoAccountsEnum,
      ),
    );
    yield r'payees';
    yield serializers.serialize(
      object.payees,
      specifiedType: const FullType(
        RecruitmentConversionSideEffectsDtoPayeesEnum,
      ),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    RecruitmentConversionSideEffectsDto object, {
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
    required RecruitmentConversionSideEffectsDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'roleGrants':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      RecruitmentConversionSideEffectsDtoRoleGrantsEnum,
                    ),
                  )
                  as RecruitmentConversionSideEffectsDtoRoleGrantsEnum;
          result.roleGrants = valueDes;
          break;
        case r'sessions':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      RecruitmentConversionSideEffectsDtoSessionsEnum,
                    ),
                  )
                  as RecruitmentConversionSideEffectsDtoSessionsEnum;
          result.sessions = valueDes;
          break;
        case r'accounts':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      RecruitmentConversionSideEffectsDtoAccountsEnum,
                    ),
                  )
                  as RecruitmentConversionSideEffectsDtoAccountsEnum;
          result.accounts = valueDes;
          break;
        case r'payees':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      RecruitmentConversionSideEffectsDtoPayeesEnum,
                    ),
                  )
                  as RecruitmentConversionSideEffectsDtoPayeesEnum;
          result.payees = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RecruitmentConversionSideEffectsDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RecruitmentConversionSideEffectsDtoBuilder();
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

class RecruitmentConversionSideEffectsDtoRoleGrantsEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'0')
  static const RecruitmentConversionSideEffectsDtoRoleGrantsEnum n0 =
      _$recruitmentConversionSideEffectsDtoRoleGrantsEnum_n0;

  static Serializer<RecruitmentConversionSideEffectsDtoRoleGrantsEnum>
  get serializer =>
      _$recruitmentConversionSideEffectsDtoRoleGrantsEnumSerializer;

  const RecruitmentConversionSideEffectsDtoRoleGrantsEnum._(String name)
    : super(name);

  static BuiltSet<RecruitmentConversionSideEffectsDtoRoleGrantsEnum>
  get values => _$recruitmentConversionSideEffectsDtoRoleGrantsEnumValues;
  static RecruitmentConversionSideEffectsDtoRoleGrantsEnum valueOf(
    String name,
  ) => _$recruitmentConversionSideEffectsDtoRoleGrantsEnumValueOf(name);
}

class RecruitmentConversionSideEffectsDtoSessionsEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'0')
  static const RecruitmentConversionSideEffectsDtoSessionsEnum n0 =
      _$recruitmentConversionSideEffectsDtoSessionsEnum_n0;

  static Serializer<RecruitmentConversionSideEffectsDtoSessionsEnum>
  get serializer => _$recruitmentConversionSideEffectsDtoSessionsEnumSerializer;

  const RecruitmentConversionSideEffectsDtoSessionsEnum._(String name)
    : super(name);

  static BuiltSet<RecruitmentConversionSideEffectsDtoSessionsEnum> get values =>
      _$recruitmentConversionSideEffectsDtoSessionsEnumValues;
  static RecruitmentConversionSideEffectsDtoSessionsEnum valueOf(String name) =>
      _$recruitmentConversionSideEffectsDtoSessionsEnumValueOf(name);
}

class RecruitmentConversionSideEffectsDtoAccountsEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'0')
  static const RecruitmentConversionSideEffectsDtoAccountsEnum n0 =
      _$recruitmentConversionSideEffectsDtoAccountsEnum_n0;

  static Serializer<RecruitmentConversionSideEffectsDtoAccountsEnum>
  get serializer => _$recruitmentConversionSideEffectsDtoAccountsEnumSerializer;

  const RecruitmentConversionSideEffectsDtoAccountsEnum._(String name)
    : super(name);

  static BuiltSet<RecruitmentConversionSideEffectsDtoAccountsEnum> get values =>
      _$recruitmentConversionSideEffectsDtoAccountsEnumValues;
  static RecruitmentConversionSideEffectsDtoAccountsEnum valueOf(String name) =>
      _$recruitmentConversionSideEffectsDtoAccountsEnumValueOf(name);
}

class RecruitmentConversionSideEffectsDtoPayeesEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'0')
  static const RecruitmentConversionSideEffectsDtoPayeesEnum n0 =
      _$recruitmentConversionSideEffectsDtoPayeesEnum_n0;

  static Serializer<RecruitmentConversionSideEffectsDtoPayeesEnum>
  get serializer => _$recruitmentConversionSideEffectsDtoPayeesEnumSerializer;

  const RecruitmentConversionSideEffectsDtoPayeesEnum._(String name)
    : super(name);

  static BuiltSet<RecruitmentConversionSideEffectsDtoPayeesEnum> get values =>
      _$recruitmentConversionSideEffectsDtoPayeesEnumValues;
  static RecruitmentConversionSideEffectsDtoPayeesEnum valueOf(String name) =>
      _$recruitmentConversionSideEffectsDtoPayeesEnumValueOf(name);
}
