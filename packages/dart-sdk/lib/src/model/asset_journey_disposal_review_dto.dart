//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'asset_journey_disposal_review_dto.g.dart';

/// AssetJourneyDisposalReviewDto
///
/// Properties:
/// * [valuation]
/// * [data]
/// * [safety]
@BuiltValue()
abstract class AssetJourneyDisposalReviewDto
    implements
        Built<
          AssetJourneyDisposalReviewDto,
          AssetJourneyDisposalReviewDtoBuilder
        > {
  @BuiltValueField(wireName: r'valuation')
  bool get valuation;

  @BuiltValueField(wireName: r'data')
  bool get data;

  @BuiltValueField(wireName: r'safety')
  bool get safety;

  AssetJourneyDisposalReviewDto._();

  factory AssetJourneyDisposalReviewDto([
    void updates(AssetJourneyDisposalReviewDtoBuilder b),
  ]) = _$AssetJourneyDisposalReviewDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AssetJourneyDisposalReviewDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AssetJourneyDisposalReviewDto> get serializer =>
      _$AssetJourneyDisposalReviewDtoSerializer();
}

class _$AssetJourneyDisposalReviewDtoSerializer
    implements PrimitiveSerializer<AssetJourneyDisposalReviewDto> {
  @override
  final Iterable<Type> types = const [
    AssetJourneyDisposalReviewDto,
    _$AssetJourneyDisposalReviewDto,
  ];

  @override
  final String wireName = r'AssetJourneyDisposalReviewDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AssetJourneyDisposalReviewDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'valuation';
    yield serializers.serialize(
      object.valuation,
      specifiedType: const FullType(bool),
    );
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(bool),
    );
    yield r'safety';
    yield serializers.serialize(
      object.safety,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AssetJourneyDisposalReviewDto object, {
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
    required AssetJourneyDisposalReviewDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'valuation':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.valuation = valueDes;
          break;
        case r'data':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.data = valueDes;
          break;
        case r'safety':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.safety = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AssetJourneyDisposalReviewDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AssetJourneyDisposalReviewDtoBuilder();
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
