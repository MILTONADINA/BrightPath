//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'asset_journey_valuation_completeness_dto.g.dart';

/// AssetJourneyValuationCompletenessDto
///
/// Properties:
/// * [currencyMissingCount]
@BuiltValue()
abstract class AssetJourneyValuationCompletenessDto
    implements
        Built<
          AssetJourneyValuationCompletenessDto,
          AssetJourneyValuationCompletenessDtoBuilder
        > {
  @BuiltValueField(wireName: r'currencyMissingCount')
  int get currencyMissingCount;

  AssetJourneyValuationCompletenessDto._();

  factory AssetJourneyValuationCompletenessDto([
    void updates(AssetJourneyValuationCompletenessDtoBuilder b),
  ]) = _$AssetJourneyValuationCompletenessDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AssetJourneyValuationCompletenessDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AssetJourneyValuationCompletenessDto> get serializer =>
      _$AssetJourneyValuationCompletenessDtoSerializer();
}

class _$AssetJourneyValuationCompletenessDtoSerializer
    implements PrimitiveSerializer<AssetJourneyValuationCompletenessDto> {
  @override
  final Iterable<Type> types = const [
    AssetJourneyValuationCompletenessDto,
    _$AssetJourneyValuationCompletenessDto,
  ];

  @override
  final String wireName = r'AssetJourneyValuationCompletenessDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AssetJourneyValuationCompletenessDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'currencyMissingCount';
    yield serializers.serialize(
      object.currencyMissingCount,
      specifiedType: const FullType(int),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AssetJourneyValuationCompletenessDto object, {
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
    required AssetJourneyValuationCompletenessDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'currencyMissingCount':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(int),
          ) as int;
          result.currencyMissingCount = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AssetJourneyValuationCompletenessDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AssetJourneyValuationCompletenessDtoBuilder();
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
