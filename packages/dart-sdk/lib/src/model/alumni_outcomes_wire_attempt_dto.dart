//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_outcomes_wire_attempt_dto.g.dart';

/// AlumniOutcomesWireAttemptDto
///
/// Properties:
/// * [intentId]
/// * [state]
/// * [denialReasons]
/// * [reconciliationRef]
/// * [reconciliationOpen]
/// * [currency]
/// * [amountMinor] - Minor units as a decimal string
@BuiltValue()
abstract class AlumniOutcomesWireAttemptDto
    implements
        Built<
          AlumniOutcomesWireAttemptDto,
          AlumniOutcomesWireAttemptDtoBuilder
        > {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'state')
  AlumniOutcomesWireAttemptDtoStateEnum get state;
  // enum stateEnum {  DENIED,  INDETERMINATE,  SETTLED,  FAILED,  };

  @BuiltValueField(wireName: r'denial_reasons')
  BuiltList<String> get denialReasons;

  @BuiltValueField(wireName: r'reconciliation_ref')
  String? get reconciliationRef;

  @BuiltValueField(wireName: r'reconciliation_open')
  bool get reconciliationOpen;

  @BuiltValueField(wireName: r'currency')
  String get currency;

  /// Minor units as a decimal string
  @BuiltValueField(wireName: r'amount_minor')
  String get amountMinor;

  AlumniOutcomesWireAttemptDto._();

  factory AlumniOutcomesWireAttemptDto([
    void updates(AlumniOutcomesWireAttemptDtoBuilder b),
  ]) = _$AlumniOutcomesWireAttemptDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AlumniOutcomesWireAttemptDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniOutcomesWireAttemptDto> get serializer =>
      _$AlumniOutcomesWireAttemptDtoSerializer();
}

class _$AlumniOutcomesWireAttemptDtoSerializer
    implements PrimitiveSerializer<AlumniOutcomesWireAttemptDto> {
  @override
  final Iterable<Type> types = const [
    AlumniOutcomesWireAttemptDto,
    _$AlumniOutcomesWireAttemptDto,
  ];

  @override
  final String wireName = r'AlumniOutcomesWireAttemptDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniOutcomesWireAttemptDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(AlumniOutcomesWireAttemptDtoStateEnum),
    );
    yield r'denial_reasons';
    yield serializers.serialize(
      object.denialReasons,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'reconciliation_ref';
    yield object.reconciliationRef == null
        ? null
        : serializers.serialize(
            object.reconciliationRef,
            specifiedType: const FullType.nullable(String),
          );
    yield r'reconciliation_open';
    yield serializers.serialize(
      object.reconciliationOpen,
      specifiedType: const FullType(bool),
    );
    yield r'currency';
    yield serializers.serialize(
      object.currency,
      specifiedType: const FullType(String),
    );
    yield r'amount_minor';
    yield serializers.serialize(
      object.amountMinor,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AlumniOutcomesWireAttemptDto object, {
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
    required AlumniOutcomesWireAttemptDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      AlumniOutcomesWireAttemptDtoStateEnum,
                    ),
                  )
                  as AlumniOutcomesWireAttemptDtoStateEnum;
          result.state = valueDes;
          break;
        case r'denial_reasons':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.denialReasons.replace(valueDes);
          break;
        case r'reconciliation_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.reconciliationRef = valueDes;
          break;
        case r'reconciliation_open':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.reconciliationOpen = valueDes;
          break;
        case r'currency':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.currency = valueDes;
          break;
        case r'amount_minor':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.amountMinor = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AlumniOutcomesWireAttemptDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniOutcomesWireAttemptDtoBuilder();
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

class AlumniOutcomesWireAttemptDtoStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'DENIED')
  static const AlumniOutcomesWireAttemptDtoStateEnum DENIED =
      _$alumniOutcomesWireAttemptDtoStateEnum_DENIED;
  @BuiltValueEnumConst(wireName: r'INDETERMINATE')
  static const AlumniOutcomesWireAttemptDtoStateEnum INDETERMINATE =
      _$alumniOutcomesWireAttemptDtoStateEnum_INDETERMINATE;
  @BuiltValueEnumConst(wireName: r'SETTLED')
  static const AlumniOutcomesWireAttemptDtoStateEnum SETTLED =
      _$alumniOutcomesWireAttemptDtoStateEnum_SETTLED;
  @BuiltValueEnumConst(wireName: r'FAILED')
  static const AlumniOutcomesWireAttemptDtoStateEnum FAILED =
      _$alumniOutcomesWireAttemptDtoStateEnum_FAILED;

  static Serializer<AlumniOutcomesWireAttemptDtoStateEnum> get serializer =>
      _$alumniOutcomesWireAttemptDtoStateEnumSerializer;

  const AlumniOutcomesWireAttemptDtoStateEnum._(String name) : super(name);

  static BuiltSet<AlumniOutcomesWireAttemptDtoStateEnum> get values =>
      _$alumniOutcomesWireAttemptDtoStateEnumValues;
  static AlumniOutcomesWireAttemptDtoStateEnum valueOf(String name) =>
      _$alumniOutcomesWireAttemptDtoStateEnumValueOf(name);
}
