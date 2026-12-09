//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/asset_journey_advisory_row_dto.dart';
import 'package:brightpath_api/src/model/asset_journey_custody_meta_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'asset_journey_advisory_page_dto.g.dart';

/// AssetJourneyAdvisoryPageDto
///
/// Properties:
/// * [data]
/// * [meta]
@BuiltValue()
abstract class AssetJourneyAdvisoryPageDto
    implements
        Built<AssetJourneyAdvisoryPageDto, AssetJourneyAdvisoryPageDtoBuilder> {
  @BuiltValueField(wireName: r'data')
  BuiltList<AssetJourneyAdvisoryRowDto> get data;

  @BuiltValueField(wireName: r'meta')
  AssetJourneyCustodyMetaDto get meta;

  AssetJourneyAdvisoryPageDto._();

  factory AssetJourneyAdvisoryPageDto([
    void updates(AssetJourneyAdvisoryPageDtoBuilder b),
  ]) = _$AssetJourneyAdvisoryPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AssetJourneyAdvisoryPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AssetJourneyAdvisoryPageDto> get serializer =>
      _$AssetJourneyAdvisoryPageDtoSerializer();
}

class _$AssetJourneyAdvisoryPageDtoSerializer
    implements PrimitiveSerializer<AssetJourneyAdvisoryPageDto> {
  @override
  final Iterable<Type> types = const [
    AssetJourneyAdvisoryPageDto,
    _$AssetJourneyAdvisoryPageDto,
  ];

  @override
  final String wireName = r'AssetJourneyAdvisoryPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AssetJourneyAdvisoryPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(BuiltList, [
        FullType(AssetJourneyAdvisoryRowDto),
      ]),
    );
    yield r'meta';
    yield serializers.serialize(
      object.meta,
      specifiedType: const FullType(AssetJourneyCustodyMetaDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AssetJourneyAdvisoryPageDto object, {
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
    required AssetJourneyAdvisoryPageDtoBuilder result,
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
                      FullType(AssetJourneyAdvisoryRowDto),
                    ]),
                  )
                  as BuiltList<AssetJourneyAdvisoryRowDto>;
          result.data.replace(valueDes);
          break;
        case r'meta':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(AssetJourneyCustodyMetaDto),
                  )
                  as AssetJourneyCustodyMetaDto;
          result.meta.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AssetJourneyAdvisoryPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AssetJourneyAdvisoryPageDtoBuilder();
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
