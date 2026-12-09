//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'asset_journey_valuation_cohort_dto.g.dart';

/// AssetJourneyValuationCohortDto
///
/// Properties:
/// * [organizationId]
/// * [asOf]
@BuiltValue()
abstract class AssetJourneyValuationCohortDto
    implements
        Built<
          AssetJourneyValuationCohortDto,
          AssetJourneyValuationCohortDtoBuilder
        > {
  @BuiltValueField(wireName: r'organizationId')
  String get organizationId;

  @BuiltValueField(wireName: r'asOf')
  DateTime get asOf;

  AssetJourneyValuationCohortDto._();

  factory AssetJourneyValuationCohortDto([
    void updates(AssetJourneyValuationCohortDtoBuilder b),
  ]) = _$AssetJourneyValuationCohortDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AssetJourneyValuationCohortDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AssetJourneyValuationCohortDto> get serializer =>
      _$AssetJourneyValuationCohortDtoSerializer();
}

class _$AssetJourneyValuationCohortDtoSerializer
    implements PrimitiveSerializer<AssetJourneyValuationCohortDto> {
  @override
  final Iterable<Type> types = const [
    AssetJourneyValuationCohortDto,
    _$AssetJourneyValuationCohortDto,
  ];

  @override
  final String wireName = r'AssetJourneyValuationCohortDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AssetJourneyValuationCohortDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'organizationId';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'asOf';
    yield serializers.serialize(
      object.asOf,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AssetJourneyValuationCohortDto object, {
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
    required AssetJourneyValuationCohortDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'organizationId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
          break;
        case r'asOf':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.asOf = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AssetJourneyValuationCohortDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AssetJourneyValuationCohortDtoBuilder();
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
