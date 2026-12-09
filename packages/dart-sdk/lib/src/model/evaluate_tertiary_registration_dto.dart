//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/tertiary_registration_accommodation_claim_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'evaluate_tertiary_registration_dto.g.dart';

/// EvaluateTertiaryRegistrationDto
///
/// Properties:
/// * [studentId]
/// * [academicYearId]
/// * [semester]
/// * [offeringIds] - Course offerings to evaluate together
/// * [accommodations] - Optional accommodation claims; an offering with no claim requires no accommodation
@BuiltValue()
abstract class EvaluateTertiaryRegistrationDto
    implements
        Built<
          EvaluateTertiaryRegistrationDto,
          EvaluateTertiaryRegistrationDtoBuilder
        > {
  @BuiltValueField(wireName: r'student_id')
  String get studentId;

  @BuiltValueField(wireName: r'academic_year_id')
  String get academicYearId;

  @BuiltValueField(wireName: r'semester')
  num get semester;

  /// Course offerings to evaluate together
  @BuiltValueField(wireName: r'offering_ids')
  BuiltList<String> get offeringIds;

  /// Optional accommodation claims; an offering with no claim requires no accommodation
  @BuiltValueField(wireName: r'accommodations')
  BuiltList<TertiaryRegistrationAccommodationClaimDto>? get accommodations;

  EvaluateTertiaryRegistrationDto._();

  factory EvaluateTertiaryRegistrationDto([
    void updates(EvaluateTertiaryRegistrationDtoBuilder b),
  ]) = _$EvaluateTertiaryRegistrationDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(EvaluateTertiaryRegistrationDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<EvaluateTertiaryRegistrationDto> get serializer =>
      _$EvaluateTertiaryRegistrationDtoSerializer();
}

class _$EvaluateTertiaryRegistrationDtoSerializer
    implements PrimitiveSerializer<EvaluateTertiaryRegistrationDto> {
  @override
  final Iterable<Type> types = const [
    EvaluateTertiaryRegistrationDto,
    _$EvaluateTertiaryRegistrationDto,
  ];

  @override
  final String wireName = r'EvaluateTertiaryRegistrationDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    EvaluateTertiaryRegistrationDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'student_id';
    yield serializers.serialize(
      object.studentId,
      specifiedType: const FullType(String),
    );
    yield r'academic_year_id';
    yield serializers.serialize(
      object.academicYearId,
      specifiedType: const FullType(String),
    );
    yield r'semester';
    yield serializers.serialize(
      object.semester,
      specifiedType: const FullType(num),
    );
    yield r'offering_ids';
    yield serializers.serialize(
      object.offeringIds,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    if (object.accommodations != null) {
      yield r'accommodations';
      yield serializers.serialize(
        object.accommodations,
        specifiedType: const FullType(BuiltList, [
          FullType(TertiaryRegistrationAccommodationClaimDto),
        ]),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    EvaluateTertiaryRegistrationDto object, {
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
    required EvaluateTertiaryRegistrationDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'student_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.studentId = valueDes;
          break;
        case r'academic_year_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.academicYearId = valueDes;
          break;
        case r'semester':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.semester = valueDes;
          break;
        case r'offering_ids':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.offeringIds.replace(valueDes);
          break;
        case r'accommodations':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(TertiaryRegistrationAccommodationClaimDto),
                    ]),
                  )
                  as BuiltList<TertiaryRegistrationAccommodationClaimDto>;
          result.accommodations.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  EvaluateTertiaryRegistrationDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = EvaluateTertiaryRegistrationDtoBuilder();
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
