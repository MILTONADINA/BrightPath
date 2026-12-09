//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_employment_transition_dto.g.dart';

/// CreateEmploymentTransitionDto
///
/// Properties:
/// * [transitionType] - Exit type. Dismissal, redundancy and transfer are not admitted by this endpoint.
/// * [intentId] - Client-generated intent id; a replay returns the same record
/// * [effectiveDate] - Effective date (YYYY-MM-DD)
/// * [jurisdiction] - Jurisdiction code selecting the policy version (e.g. KE, NG-LA)
/// * [evidenceRef] - Opaque reference to the evidence record. Evidence text is never accepted.
/// * [verifiedIntent] - Employee intent was verified (required for resignation and retirement)
/// * [verifiedBy] - Second authorized person verifying a death closure (must differ from the recorder)
@BuiltValue()
abstract class CreateEmploymentTransitionDto
    implements
        Built<
          CreateEmploymentTransitionDto,
          CreateEmploymentTransitionDtoBuilder
        > {
  /// Exit type. Dismissal, redundancy and transfer are not admitted by this endpoint.
  @BuiltValueField(wireName: r'transition_type')
  CreateEmploymentTransitionDtoTransitionTypeEnum get transitionType;
  // enum transitionTypeEnum {  resignation,  contract_end,  retirement,  death_closure,  };

  /// Client-generated intent id; a replay returns the same record
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Effective date (YYYY-MM-DD)
  @BuiltValueField(wireName: r'effective_date')
  String get effectiveDate;

  /// Jurisdiction code selecting the policy version (e.g. KE, NG-LA)
  @BuiltValueField(wireName: r'jurisdiction')
  String get jurisdiction;

  /// Opaque reference to the evidence record. Evidence text is never accepted.
  @BuiltValueField(wireName: r'evidence_ref')
  String get evidenceRef;

  /// Employee intent was verified (required for resignation and retirement)
  @BuiltValueField(wireName: r'verified_intent')
  bool? get verifiedIntent;

  /// Second authorized person verifying a death closure (must differ from the recorder)
  @BuiltValueField(wireName: r'verified_by')
  String? get verifiedBy;

  CreateEmploymentTransitionDto._();

  factory CreateEmploymentTransitionDto([
    void updates(CreateEmploymentTransitionDtoBuilder b),
  ]) = _$CreateEmploymentTransitionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreateEmploymentTransitionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreateEmploymentTransitionDto> get serializer =>
      _$CreateEmploymentTransitionDtoSerializer();
}

class _$CreateEmploymentTransitionDtoSerializer
    implements PrimitiveSerializer<CreateEmploymentTransitionDto> {
  @override
  final Iterable<Type> types = const [
    CreateEmploymentTransitionDto,
    _$CreateEmploymentTransitionDto,
  ];

  @override
  final String wireName = r'CreateEmploymentTransitionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreateEmploymentTransitionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'transition_type';
    yield serializers.serialize(
      object.transitionType,
      specifiedType: const FullType(
        CreateEmploymentTransitionDtoTransitionTypeEnum,
      ),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'effective_date';
    yield serializers.serialize(
      object.effectiveDate,
      specifiedType: const FullType(String),
    );
    yield r'jurisdiction';
    yield serializers.serialize(
      object.jurisdiction,
      specifiedType: const FullType(String),
    );
    yield r'evidence_ref';
    yield serializers.serialize(
      object.evidenceRef,
      specifiedType: const FullType(String),
    );
    if (object.verifiedIntent != null) {
      yield r'verified_intent';
      yield serializers.serialize(
        object.verifiedIntent,
        specifiedType: const FullType(bool),
      );
    }
    if (object.verifiedBy != null) {
      yield r'verified_by';
      yield serializers.serialize(
        object.verifiedBy,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    CreateEmploymentTransitionDto object, {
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
    required CreateEmploymentTransitionDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'transition_type':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      CreateEmploymentTransitionDtoTransitionTypeEnum,
                    ),
                  )
                  as CreateEmploymentTransitionDtoTransitionTypeEnum;
          result.transitionType = valueDes;
          break;
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        case r'effective_date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.effectiveDate = valueDes;
          break;
        case r'jurisdiction':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.jurisdiction = valueDes;
          break;
        case r'evidence_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.evidenceRef = valueDes;
          break;
        case r'verified_intent':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.verifiedIntent = valueDes;
          break;
        case r'verified_by':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.verifiedBy = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CreateEmploymentTransitionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreateEmploymentTransitionDtoBuilder();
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

class CreateEmploymentTransitionDtoTransitionTypeEnum extends EnumClass {
  /// Exit type. Dismissal, redundancy and transfer are not admitted by this endpoint.
  @BuiltValueEnumConst(wireName: r'resignation')
  static const CreateEmploymentTransitionDtoTransitionTypeEnum resignation =
      _$createEmploymentTransitionDtoTransitionTypeEnum_resignation;

  /// Exit type. Dismissal, redundancy and transfer are not admitted by this endpoint.
  @BuiltValueEnumConst(wireName: r'contract_end')
  static const CreateEmploymentTransitionDtoTransitionTypeEnum contractEnd =
      _$createEmploymentTransitionDtoTransitionTypeEnum_contractEnd;

  /// Exit type. Dismissal, redundancy and transfer are not admitted by this endpoint.
  @BuiltValueEnumConst(wireName: r'retirement')
  static const CreateEmploymentTransitionDtoTransitionTypeEnum retirement =
      _$createEmploymentTransitionDtoTransitionTypeEnum_retirement;

  /// Exit type. Dismissal, redundancy and transfer are not admitted by this endpoint.
  @BuiltValueEnumConst(wireName: r'death_closure')
  static const CreateEmploymentTransitionDtoTransitionTypeEnum deathClosure =
      _$createEmploymentTransitionDtoTransitionTypeEnum_deathClosure;

  static Serializer<CreateEmploymentTransitionDtoTransitionTypeEnum>
  get serializer => _$createEmploymentTransitionDtoTransitionTypeEnumSerializer;

  const CreateEmploymentTransitionDtoTransitionTypeEnum._(String name)
    : super(name);

  static BuiltSet<CreateEmploymentTransitionDtoTransitionTypeEnum> get values =>
      _$createEmploymentTransitionDtoTransitionTypeEnumValues;
  static CreateEmploymentTransitionDtoTransitionTypeEnum valueOf(String name) =>
      _$createEmploymentTransitionDtoTransitionTypeEnumValueOf(name);
}
