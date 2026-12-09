//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/asset_journey_scan_result_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'asset_journey_scan_batch_result_dto.g.dart';

/// AssetJourneyScanBatchResultDto
///
/// Properties:
/// * [results]
@BuiltValue()
abstract class AssetJourneyScanBatchResultDto
    implements
        Built<
          AssetJourneyScanBatchResultDto,
          AssetJourneyScanBatchResultDtoBuilder
        > {
  @BuiltValueField(wireName: r'results')
  BuiltList<AssetJourneyScanResultDto> get results;

  AssetJourneyScanBatchResultDto._();

  factory AssetJourneyScanBatchResultDto([
    void updates(AssetJourneyScanBatchResultDtoBuilder b),
  ]) = _$AssetJourneyScanBatchResultDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AssetJourneyScanBatchResultDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AssetJourneyScanBatchResultDto> get serializer =>
      _$AssetJourneyScanBatchResultDtoSerializer();
}

class _$AssetJourneyScanBatchResultDtoSerializer
    implements PrimitiveSerializer<AssetJourneyScanBatchResultDto> {
  @override
  final Iterable<Type> types = const [
    AssetJourneyScanBatchResultDto,
    _$AssetJourneyScanBatchResultDto,
  ];

  @override
  final String wireName = r'AssetJourneyScanBatchResultDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AssetJourneyScanBatchResultDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'results';
    yield serializers.serialize(
      object.results,
      specifiedType: const FullType(BuiltList, [
        FullType(AssetJourneyScanResultDto),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AssetJourneyScanBatchResultDto object, {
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
    required AssetJourneyScanBatchResultDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'results':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(AssetJourneyScanResultDto),
                    ]),
                  )
                  as BuiltList<AssetJourneyScanResultDto>;
          result.results.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AssetJourneyScanBatchResultDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AssetJourneyScanBatchResultDtoBuilder();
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
