//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'principal_capabilities_exit_work_item_dto.g.dart';

/// PrincipalCapabilitiesExitWorkItemDto
///
/// Properties:
/// * [kind]
/// * [state]
/// * [detail] - Machine-readable outcome, e.g. FENCED_2 or RETRY
/// * [updatedAt]
@BuiltValue()
abstract class PrincipalCapabilitiesExitWorkItemDto
    implements
        Built<
          PrincipalCapabilitiesExitWorkItemDto,
          PrincipalCapabilitiesExitWorkItemDtoBuilder
        > {
  @BuiltValueField(wireName: r'kind')
  PrincipalCapabilitiesExitWorkItemDtoKindEnum get kind;
  // enum kindEnum {  GRANTS,  SESSIONS,  ASSETS,  HANDOVER,  RETENTION,  PAYROLL_RECOVERY,  };

  @BuiltValueField(wireName: r'state')
  PrincipalCapabilitiesExitWorkItemDtoStateEnum get state;
  // enum stateEnum {  PENDING,  DONE,  FAILED,  PRESERVED,  OPEN_ELSEWHERE,  };

  /// Machine-readable outcome, e.g. FENCED_2 or RETRY
  @BuiltValueField(wireName: r'detail')
  String? get detail;

  @BuiltValueField(wireName: r'updated_at')
  DateTime get updatedAt;

  PrincipalCapabilitiesExitWorkItemDto._();

  factory PrincipalCapabilitiesExitWorkItemDto([
    void updates(PrincipalCapabilitiesExitWorkItemDtoBuilder b),
  ]) = _$PrincipalCapabilitiesExitWorkItemDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PrincipalCapabilitiesExitWorkItemDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PrincipalCapabilitiesExitWorkItemDto> get serializer =>
      _$PrincipalCapabilitiesExitWorkItemDtoSerializer();
}

class _$PrincipalCapabilitiesExitWorkItemDtoSerializer
    implements PrimitiveSerializer<PrincipalCapabilitiesExitWorkItemDto> {
  @override
  final Iterable<Type> types = const [
    PrincipalCapabilitiesExitWorkItemDto,
    _$PrincipalCapabilitiesExitWorkItemDto,
  ];

  @override
  final String wireName = r'PrincipalCapabilitiesExitWorkItemDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PrincipalCapabilitiesExitWorkItemDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'kind';
    yield serializers.serialize(
      object.kind,
      specifiedType: const FullType(
        PrincipalCapabilitiesExitWorkItemDtoKindEnum,
      ),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(
        PrincipalCapabilitiesExitWorkItemDtoStateEnum,
      ),
    );
    yield r'detail';
    yield object.detail == null
        ? null
        : serializers.serialize(
            object.detail,
            specifiedType: const FullType.nullable(String),
          );
    yield r'updated_at';
    yield serializers.serialize(
      object.updatedAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    PrincipalCapabilitiesExitWorkItemDto object, {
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
    required PrincipalCapabilitiesExitWorkItemDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      PrincipalCapabilitiesExitWorkItemDtoKindEnum,
                    ),
                  )
                  as PrincipalCapabilitiesExitWorkItemDtoKindEnum;
          result.kind = valueDes;
          break;
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      PrincipalCapabilitiesExitWorkItemDtoStateEnum,
                    ),
                  )
                  as PrincipalCapabilitiesExitWorkItemDtoStateEnum;
          result.state = valueDes;
          break;
        case r'detail':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.detail = valueDes;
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
  PrincipalCapabilitiesExitWorkItemDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PrincipalCapabilitiesExitWorkItemDtoBuilder();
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

class PrincipalCapabilitiesExitWorkItemDtoKindEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'GRANTS')
  static const PrincipalCapabilitiesExitWorkItemDtoKindEnum GRANTS =
      _$principalCapabilitiesExitWorkItemDtoKindEnum_GRANTS;
  @BuiltValueEnumConst(wireName: r'SESSIONS')
  static const PrincipalCapabilitiesExitWorkItemDtoKindEnum SESSIONS =
      _$principalCapabilitiesExitWorkItemDtoKindEnum_SESSIONS;
  @BuiltValueEnumConst(wireName: r'ASSETS')
  static const PrincipalCapabilitiesExitWorkItemDtoKindEnum ASSETS =
      _$principalCapabilitiesExitWorkItemDtoKindEnum_ASSETS;
  @BuiltValueEnumConst(wireName: r'HANDOVER')
  static const PrincipalCapabilitiesExitWorkItemDtoKindEnum HANDOVER =
      _$principalCapabilitiesExitWorkItemDtoKindEnum_HANDOVER;
  @BuiltValueEnumConst(wireName: r'RETENTION')
  static const PrincipalCapabilitiesExitWorkItemDtoKindEnum RETENTION =
      _$principalCapabilitiesExitWorkItemDtoKindEnum_RETENTION;
  @BuiltValueEnumConst(wireName: r'PAYROLL_RECOVERY')
  static const PrincipalCapabilitiesExitWorkItemDtoKindEnum PAYROLL_RECOVERY =
      _$principalCapabilitiesExitWorkItemDtoKindEnum_PAYROLL_RECOVERY;

  static Serializer<PrincipalCapabilitiesExitWorkItemDtoKindEnum>
  get serializer => _$principalCapabilitiesExitWorkItemDtoKindEnumSerializer;

  const PrincipalCapabilitiesExitWorkItemDtoKindEnum._(String name)
    : super(name);

  static BuiltSet<PrincipalCapabilitiesExitWorkItemDtoKindEnum> get values =>
      _$principalCapabilitiesExitWorkItemDtoKindEnumValues;
  static PrincipalCapabilitiesExitWorkItemDtoKindEnum valueOf(String name) =>
      _$principalCapabilitiesExitWorkItemDtoKindEnumValueOf(name);
}

class PrincipalCapabilitiesExitWorkItemDtoStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'PENDING')
  static const PrincipalCapabilitiesExitWorkItemDtoStateEnum PENDING =
      _$principalCapabilitiesExitWorkItemDtoStateEnum_PENDING;
  @BuiltValueEnumConst(wireName: r'DONE')
  static const PrincipalCapabilitiesExitWorkItemDtoStateEnum DONE =
      _$principalCapabilitiesExitWorkItemDtoStateEnum_DONE;
  @BuiltValueEnumConst(wireName: r'FAILED')
  static const PrincipalCapabilitiesExitWorkItemDtoStateEnum FAILED =
      _$principalCapabilitiesExitWorkItemDtoStateEnum_FAILED;
  @BuiltValueEnumConst(wireName: r'PRESERVED')
  static const PrincipalCapabilitiesExitWorkItemDtoStateEnum PRESERVED =
      _$principalCapabilitiesExitWorkItemDtoStateEnum_PRESERVED;
  @BuiltValueEnumConst(wireName: r'OPEN_ELSEWHERE')
  static const PrincipalCapabilitiesExitWorkItemDtoStateEnum OPEN_ELSEWHERE =
      _$principalCapabilitiesExitWorkItemDtoStateEnum_OPEN_ELSEWHERE;

  static Serializer<PrincipalCapabilitiesExitWorkItemDtoStateEnum>
  get serializer => _$principalCapabilitiesExitWorkItemDtoStateEnumSerializer;

  const PrincipalCapabilitiesExitWorkItemDtoStateEnum._(String name)
    : super(name);

  static BuiltSet<PrincipalCapabilitiesExitWorkItemDtoStateEnum> get values =>
      _$principalCapabilitiesExitWorkItemDtoStateEnumValues;
  static PrincipalCapabilitiesExitWorkItemDtoStateEnum valueOf(String name) =>
      _$principalCapabilitiesExitWorkItemDtoStateEnumValueOf(name);
}
