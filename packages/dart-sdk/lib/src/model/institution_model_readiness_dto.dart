//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/institution_model_readiness_item_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'institution_model_readiness_dto.g.dart';

/// InstitutionModelReadinessDto
///
/// Properties:
/// * [label]
/// * [caseId]
/// * [caseVersionNo]
/// * [regulatorRef]
/// * [jurisdictionCode]
/// * [routeRef]
/// * [checklistVersionRef]
/// * [currentChecklistVersionRef]
/// * [stale]
/// * [staleReason]
/// * [preparationReady] - Preparation readiness only; never eligibility or registration.
/// * [submittedToRegulator]
/// * [items]
@BuiltValue()
abstract class InstitutionModelReadinessDto
    implements
        Built<
          InstitutionModelReadinessDto,
          InstitutionModelReadinessDtoBuilder
        > {
  @BuiltValueField(wireName: r'label')
  InstitutionModelReadinessDtoLabelEnum get label;
  // enum labelEnum {  Preparation only - this is not a registration or a licence,  };

  @BuiltValueField(wireName: r'case_id')
  String get caseId;

  @BuiltValueField(wireName: r'case_version_no')
  num get caseVersionNo;

  @BuiltValueField(wireName: r'regulator_ref')
  String get regulatorRef;

  @BuiltValueField(wireName: r'jurisdiction_code')
  String get jurisdictionCode;

  @BuiltValueField(wireName: r'route_ref')
  String get routeRef;

  @BuiltValueField(wireName: r'checklist_version_ref')
  String get checklistVersionRef;

  @BuiltValueField(wireName: r'current_checklist_version_ref')
  String? get currentChecklistVersionRef;

  @BuiltValueField(wireName: r'stale')
  bool get stale;

  @BuiltValueField(wireName: r'stale_reason')
  String? get staleReason;

  /// Preparation readiness only; never eligibility or registration.
  @BuiltValueField(wireName: r'preparation_ready')
  bool get preparationReady;

  @BuiltValueField(wireName: r'submitted_to_regulator')
  bool get submittedToRegulator;

  @BuiltValueField(wireName: r'items')
  BuiltList<InstitutionModelReadinessItemDto> get items;

  InstitutionModelReadinessDto._();

  factory InstitutionModelReadinessDto([
    void updates(InstitutionModelReadinessDtoBuilder b),
  ]) = _$InstitutionModelReadinessDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(InstitutionModelReadinessDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<InstitutionModelReadinessDto> get serializer =>
      _$InstitutionModelReadinessDtoSerializer();
}

class _$InstitutionModelReadinessDtoSerializer
    implements PrimitiveSerializer<InstitutionModelReadinessDto> {
  @override
  final Iterable<Type> types = const [
    InstitutionModelReadinessDto,
    _$InstitutionModelReadinessDto,
  ];

  @override
  final String wireName = r'InstitutionModelReadinessDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    InstitutionModelReadinessDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'label';
    yield serializers.serialize(
      object.label,
      specifiedType: const FullType(InstitutionModelReadinessDtoLabelEnum),
    );
    yield r'case_id';
    yield serializers.serialize(
      object.caseId,
      specifiedType: const FullType(String),
    );
    yield r'case_version_no';
    yield serializers.serialize(
      object.caseVersionNo,
      specifiedType: const FullType(num),
    );
    yield r'regulator_ref';
    yield serializers.serialize(
      object.regulatorRef,
      specifiedType: const FullType(String),
    );
    yield r'jurisdiction_code';
    yield serializers.serialize(
      object.jurisdictionCode,
      specifiedType: const FullType(String),
    );
    yield r'route_ref';
    yield serializers.serialize(
      object.routeRef,
      specifiedType: const FullType(String),
    );
    yield r'checklist_version_ref';
    yield serializers.serialize(
      object.checklistVersionRef,
      specifiedType: const FullType(String),
    );
    yield r'current_checklist_version_ref';
    yield object.currentChecklistVersionRef == null
        ? null
        : serializers.serialize(
            object.currentChecklistVersionRef,
            specifiedType: const FullType.nullable(String),
          );
    yield r'stale';
    yield serializers.serialize(
      object.stale,
      specifiedType: const FullType(bool),
    );
    yield r'stale_reason';
    yield object.staleReason == null
        ? null
        : serializers.serialize(
            object.staleReason,
            specifiedType: const FullType.nullable(String),
          );
    yield r'preparation_ready';
    yield serializers.serialize(
      object.preparationReady,
      specifiedType: const FullType(bool),
    );
    yield r'submitted_to_regulator';
    yield serializers.serialize(
      object.submittedToRegulator,
      specifiedType: const FullType(bool),
    );
    yield r'items';
    yield serializers.serialize(
      object.items,
      specifiedType: const FullType(BuiltList, [
        FullType(InstitutionModelReadinessItemDto),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    InstitutionModelReadinessDto object, {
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
    required InstitutionModelReadinessDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'label':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      InstitutionModelReadinessDtoLabelEnum,
                    ),
                  )
                  as InstitutionModelReadinessDtoLabelEnum;
          result.label = valueDes;
          break;
        case r'case_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.caseId = valueDes;
          break;
        case r'case_version_no':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.caseVersionNo = valueDes;
          break;
        case r'regulator_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.regulatorRef = valueDes;
          break;
        case r'jurisdiction_code':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.jurisdictionCode = valueDes;
          break;
        case r'route_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.routeRef = valueDes;
          break;
        case r'checklist_version_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.checklistVersionRef = valueDes;
          break;
        case r'current_checklist_version_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.currentChecklistVersionRef = valueDes;
          break;
        case r'stale':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.stale = valueDes;
          break;
        case r'stale_reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.staleReason = valueDes;
          break;
        case r'preparation_ready':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.preparationReady = valueDes;
          break;
        case r'submitted_to_regulator':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.submittedToRegulator = valueDes;
          break;
        case r'items':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(InstitutionModelReadinessItemDto),
                    ]),
                  )
                  as BuiltList<InstitutionModelReadinessItemDto>;
          result.items.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  InstitutionModelReadinessDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = InstitutionModelReadinessDtoBuilder();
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

class InstitutionModelReadinessDtoLabelEnum extends EnumClass {
  @BuiltValueEnumConst(
    wireName: r'Preparation only - this is not a registration or a licence',
  )
  static const InstitutionModelReadinessDtoLabelEnum
  preparationOnlyThisIsNotARegistrationOrALicence =
      _$institutionModelReadinessDtoLabelEnum_preparationOnlyThisIsNotARegistrationOrALicence;

  static Serializer<InstitutionModelReadinessDtoLabelEnum> get serializer =>
      _$institutionModelReadinessDtoLabelEnumSerializer;

  const InstitutionModelReadinessDtoLabelEnum._(String name) : super(name);

  static BuiltSet<InstitutionModelReadinessDtoLabelEnum> get values =>
      _$institutionModelReadinessDtoLabelEnumValues;
  static InstitutionModelReadinessDtoLabelEnum valueOf(String name) =>
      _$institutionModelReadinessDtoLabelEnumValueOf(name);
}
