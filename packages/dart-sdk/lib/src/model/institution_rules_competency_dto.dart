//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'institution_rules_competency_dto.g.dart';

/// InstitutionRulesCompetencyDto
///
/// Properties:
/// * [code]
/// * [title]
/// * [status] - A retired competency stays on old assessments; new ones cannot use it.
@BuiltValue()
abstract class InstitutionRulesCompetencyDto
    implements
        Built<
          InstitutionRulesCompetencyDto,
          InstitutionRulesCompetencyDtoBuilder
        > {
  @BuiltValueField(wireName: r'code')
  String get code;

  @BuiltValueField(wireName: r'title')
  String get title;

  /// A retired competency stays on old assessments; new ones cannot use it.
  @BuiltValueField(wireName: r'status')
  InstitutionRulesCompetencyDtoStatusEnum get status;
  // enum statusEnum {  active,  retired,  };

  InstitutionRulesCompetencyDto._();

  factory InstitutionRulesCompetencyDto([
    void updates(InstitutionRulesCompetencyDtoBuilder b),
  ]) = _$InstitutionRulesCompetencyDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(InstitutionRulesCompetencyDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<InstitutionRulesCompetencyDto> get serializer =>
      _$InstitutionRulesCompetencyDtoSerializer();
}

class _$InstitutionRulesCompetencyDtoSerializer
    implements PrimitiveSerializer<InstitutionRulesCompetencyDto> {
  @override
  final Iterable<Type> types = const [
    InstitutionRulesCompetencyDto,
    _$InstitutionRulesCompetencyDto,
  ];

  @override
  final String wireName = r'InstitutionRulesCompetencyDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    InstitutionRulesCompetencyDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'code';
    yield serializers.serialize(
      object.code,
      specifiedType: const FullType(String),
    );
    yield r'title';
    yield serializers.serialize(
      object.title,
      specifiedType: const FullType(String),
    );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(InstitutionRulesCompetencyDtoStatusEnum),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    InstitutionRulesCompetencyDto object, {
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
    required InstitutionRulesCompetencyDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'code':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.code = valueDes;
          break;
        case r'title':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.title = valueDes;
          break;
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      InstitutionRulesCompetencyDtoStatusEnum,
                    ),
                  )
                  as InstitutionRulesCompetencyDtoStatusEnum;
          result.status = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  InstitutionRulesCompetencyDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = InstitutionRulesCompetencyDtoBuilder();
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

class InstitutionRulesCompetencyDtoStatusEnum extends EnumClass {
  /// A retired competency stays on old assessments; new ones cannot use it.
  @BuiltValueEnumConst(wireName: r'active')
  static const InstitutionRulesCompetencyDtoStatusEnum active =
      _$institutionRulesCompetencyDtoStatusEnum_active;

  /// A retired competency stays on old assessments; new ones cannot use it.
  @BuiltValueEnumConst(wireName: r'retired')
  static const InstitutionRulesCompetencyDtoStatusEnum retired =
      _$institutionRulesCompetencyDtoStatusEnum_retired;

  static Serializer<InstitutionRulesCompetencyDtoStatusEnum> get serializer =>
      _$institutionRulesCompetencyDtoStatusEnumSerializer;

  const InstitutionRulesCompetencyDtoStatusEnum._(String name) : super(name);

  static BuiltSet<InstitutionRulesCompetencyDtoStatusEnum> get values =>
      _$institutionRulesCompetencyDtoStatusEnumValues;
  static InstitutionRulesCompetencyDtoStatusEnum valueOf(String name) =>
      _$institutionRulesCompetencyDtoStatusEnumValueOf(name);
}
