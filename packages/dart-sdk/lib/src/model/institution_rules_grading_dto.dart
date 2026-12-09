//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/institution_rules_grade_band_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'institution_rules_grading_dto.g.dart';

/// InstitutionRulesGradingDto
///
/// Properties:
/// * [scaleName]
/// * [bands]
@BuiltValue()
abstract class InstitutionRulesGradingDto
    implements
        Built<InstitutionRulesGradingDto, InstitutionRulesGradingDtoBuilder> {
  @BuiltValueField(wireName: r'scale_name')
  String? get scaleName;

  @BuiltValueField(wireName: r'bands')
  BuiltList<InstitutionRulesGradeBandDto>? get bands;

  InstitutionRulesGradingDto._();

  factory InstitutionRulesGradingDto([
    void updates(InstitutionRulesGradingDtoBuilder b),
  ]) = _$InstitutionRulesGradingDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(InstitutionRulesGradingDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<InstitutionRulesGradingDto> get serializer =>
      _$InstitutionRulesGradingDtoSerializer();
}

class _$InstitutionRulesGradingDtoSerializer
    implements PrimitiveSerializer<InstitutionRulesGradingDto> {
  @override
  final Iterable<Type> types = const [
    InstitutionRulesGradingDto,
    _$InstitutionRulesGradingDto,
  ];

  @override
  final String wireName = r'InstitutionRulesGradingDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    InstitutionRulesGradingDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.scaleName != null) {
      yield r'scale_name';
      yield serializers.serialize(
        object.scaleName,
        specifiedType: const FullType.nullable(String),
      );
    }
    if (object.bands != null) {
      yield r'bands';
      yield serializers.serialize(
        object.bands,
        specifiedType: const FullType.nullable(BuiltList, [
          FullType(InstitutionRulesGradeBandDto),
        ]),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    InstitutionRulesGradingDto object, {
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
    required InstitutionRulesGradingDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'scale_name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.scaleName = valueDes;
          break;
        case r'bands':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(BuiltList, [
                      FullType(InstitutionRulesGradeBandDto),
                    ]),
                  )
                  as BuiltList<InstitutionRulesGradeBandDto>?;
          if (valueDes == null) continue;
          result.bands.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  InstitutionRulesGradingDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = InstitutionRulesGradingDtoBuilder();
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
