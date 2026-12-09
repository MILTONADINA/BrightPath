//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'institution_model_registration_case_dto.g.dart';

/// InstitutionModelRegistrationCaseDto
///
/// Properties:
/// * [id]
/// * [stableId]
/// * [versionNo]
/// * [supersedesId]
/// * [regulatorRef]
/// * [jurisdictionCode]
/// * [routeRef]
/// * [checklistVersionRef]
/// * [state]
/// * [staleReason]
/// * [label]
@BuiltValue()
abstract class InstitutionModelRegistrationCaseDto
    implements
        Built<
          InstitutionModelRegistrationCaseDto,
          InstitutionModelRegistrationCaseDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'stable_id')
  String get stableId;

  @BuiltValueField(wireName: r'version_no')
  num get versionNo;

  @BuiltValueField(wireName: r'supersedes_id')
  String? get supersedesId;

  @BuiltValueField(wireName: r'regulator_ref')
  String get regulatorRef;

  @BuiltValueField(wireName: r'jurisdiction_code')
  String get jurisdictionCode;

  @BuiltValueField(wireName: r'route_ref')
  String get routeRef;

  @BuiltValueField(wireName: r'checklist_version_ref')
  String get checklistVersionRef;

  @BuiltValueField(wireName: r'state')
  InstitutionModelRegistrationCaseDtoStateEnum get state;
  // enum stateEnum {  open,  stale,  };

  @BuiltValueField(wireName: r'stale_reason')
  String? get staleReason;

  @BuiltValueField(wireName: r'label')
  InstitutionModelRegistrationCaseDtoLabelEnum get label;
  // enum labelEnum {  Preparation only - this is not a registration or a licence,  };

  InstitutionModelRegistrationCaseDto._();

  factory InstitutionModelRegistrationCaseDto([
    void updates(InstitutionModelRegistrationCaseDtoBuilder b),
  ]) = _$InstitutionModelRegistrationCaseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(InstitutionModelRegistrationCaseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<InstitutionModelRegistrationCaseDto> get serializer =>
      _$InstitutionModelRegistrationCaseDtoSerializer();
}

class _$InstitutionModelRegistrationCaseDtoSerializer
    implements PrimitiveSerializer<InstitutionModelRegistrationCaseDto> {
  @override
  final Iterable<Type> types = const [
    InstitutionModelRegistrationCaseDto,
    _$InstitutionModelRegistrationCaseDto,
  ];

  @override
  final String wireName = r'InstitutionModelRegistrationCaseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    InstitutionModelRegistrationCaseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'stable_id';
    yield serializers.serialize(
      object.stableId,
      specifiedType: const FullType(String),
    );
    yield r'version_no';
    yield serializers.serialize(
      object.versionNo,
      specifiedType: const FullType(num),
    );
    yield r'supersedes_id';
    yield object.supersedesId == null
        ? null
        : serializers.serialize(
            object.supersedesId,
            specifiedType: const FullType.nullable(String),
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
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(
        InstitutionModelRegistrationCaseDtoStateEnum,
      ),
    );
    yield r'stale_reason';
    yield object.staleReason == null
        ? null
        : serializers.serialize(
            object.staleReason,
            specifiedType: const FullType.nullable(String),
          );
    yield r'label';
    yield serializers.serialize(
      object.label,
      specifiedType: const FullType(
        InstitutionModelRegistrationCaseDtoLabelEnum,
      ),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    InstitutionModelRegistrationCaseDto object, {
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
    required InstitutionModelRegistrationCaseDtoBuilder result,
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
        case r'stable_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.stableId = valueDes;
          break;
        case r'version_no':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.versionNo = valueDes;
          break;
        case r'supersedes_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.supersedesId = valueDes;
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
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      InstitutionModelRegistrationCaseDtoStateEnum,
                    ),
                  )
                  as InstitutionModelRegistrationCaseDtoStateEnum;
          result.state = valueDes;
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
        case r'label':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      InstitutionModelRegistrationCaseDtoLabelEnum,
                    ),
                  )
                  as InstitutionModelRegistrationCaseDtoLabelEnum;
          result.label = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  InstitutionModelRegistrationCaseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = InstitutionModelRegistrationCaseDtoBuilder();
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

class InstitutionModelRegistrationCaseDtoStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'open')
  static const InstitutionModelRegistrationCaseDtoStateEnum open =
      _$institutionModelRegistrationCaseDtoStateEnum_open;
  @BuiltValueEnumConst(wireName: r'stale')
  static const InstitutionModelRegistrationCaseDtoStateEnum stale =
      _$institutionModelRegistrationCaseDtoStateEnum_stale;

  static Serializer<InstitutionModelRegistrationCaseDtoStateEnum>
  get serializer => _$institutionModelRegistrationCaseDtoStateEnumSerializer;

  const InstitutionModelRegistrationCaseDtoStateEnum._(String name)
    : super(name);

  static BuiltSet<InstitutionModelRegistrationCaseDtoStateEnum> get values =>
      _$institutionModelRegistrationCaseDtoStateEnumValues;
  static InstitutionModelRegistrationCaseDtoStateEnum valueOf(String name) =>
      _$institutionModelRegistrationCaseDtoStateEnumValueOf(name);
}

class InstitutionModelRegistrationCaseDtoLabelEnum extends EnumClass {
  @BuiltValueEnumConst(
    wireName: r'Preparation only - this is not a registration or a licence',
  )
  static const InstitutionModelRegistrationCaseDtoLabelEnum
  preparationOnlyThisIsNotARegistrationOrALicence =
      _$institutionModelRegistrationCaseDtoLabelEnum_preparationOnlyThisIsNotARegistrationOrALicence;

  static Serializer<InstitutionModelRegistrationCaseDtoLabelEnum>
  get serializer => _$institutionModelRegistrationCaseDtoLabelEnumSerializer;

  const InstitutionModelRegistrationCaseDtoLabelEnum._(String name)
    : super(name);

  static BuiltSet<InstitutionModelRegistrationCaseDtoLabelEnum> get values =>
      _$institutionModelRegistrationCaseDtoLabelEnumValues;
  static InstitutionModelRegistrationCaseDtoLabelEnum valueOf(String name) =>
      _$institutionModelRegistrationCaseDtoLabelEnumValueOf(name);
}
