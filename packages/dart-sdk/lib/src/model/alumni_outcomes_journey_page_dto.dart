//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/alumni_outcomes_journey_row_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/alumni_outcomes_claim_decision_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_outcomes_journey_page_dto.g.dart';

/// AlumniOutcomesJourneyPageDto
///
/// Properties:
/// * [data]
/// * [claimsOnPage]
/// * [nextCursor]
@BuiltValue()
abstract class AlumniOutcomesJourneyPageDto
    implements
        Built<
          AlumniOutcomesJourneyPageDto,
          AlumniOutcomesJourneyPageDtoBuilder
        > {
  @BuiltValueField(wireName: r'data')
  BuiltList<AlumniOutcomesJourneyRowDto> get data;

  @BuiltValueField(wireName: r'claims_on_page')
  BuiltList<AlumniOutcomesClaimDecisionDto> get claimsOnPage;

  @BuiltValueField(wireName: r'next_cursor')
  String? get nextCursor;

  AlumniOutcomesJourneyPageDto._();

  factory AlumniOutcomesJourneyPageDto([
    void updates(AlumniOutcomesJourneyPageDtoBuilder b),
  ]) = _$AlumniOutcomesJourneyPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AlumniOutcomesJourneyPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniOutcomesJourneyPageDto> get serializer =>
      _$AlumniOutcomesJourneyPageDtoSerializer();
}

class _$AlumniOutcomesJourneyPageDtoSerializer
    implements PrimitiveSerializer<AlumniOutcomesJourneyPageDto> {
  @override
  final Iterable<Type> types = const [
    AlumniOutcomesJourneyPageDto,
    _$AlumniOutcomesJourneyPageDto,
  ];

  @override
  final String wireName = r'AlumniOutcomesJourneyPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniOutcomesJourneyPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(BuiltList, [
        FullType(AlumniOutcomesJourneyRowDto),
      ]),
    );
    yield r'claims_on_page';
    yield serializers.serialize(
      object.claimsOnPage,
      specifiedType: const FullType(BuiltList, [
        FullType(AlumniOutcomesClaimDecisionDto),
      ]),
    );
    yield r'next_cursor';
    yield object.nextCursor == null
        ? null
        : serializers.serialize(
            object.nextCursor,
            specifiedType: const FullType.nullable(String),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    AlumniOutcomesJourneyPageDto object, {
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
    required AlumniOutcomesJourneyPageDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'data':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(AlumniOutcomesJourneyRowDto),
                    ]),
                  )
                  as BuiltList<AlumniOutcomesJourneyRowDto>;
          result.data.replace(valueDes);
          break;
        case r'claims_on_page':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(AlumniOutcomesClaimDecisionDto),
                    ]),
                  )
                  as BuiltList<AlumniOutcomesClaimDecisionDto>;
          result.claimsOnPage.replace(valueDes);
          break;
        case r'next_cursor':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.nextCursor = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AlumniOutcomesJourneyPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniOutcomesJourneyPageDtoBuilder();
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
