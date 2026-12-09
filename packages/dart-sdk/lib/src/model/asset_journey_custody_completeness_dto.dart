//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'asset_journey_custody_completeness_dto.g.dart';

/// AssetJourneyCustodyCompletenessDto
///
/// Properties:
/// * [rowsWithMissingFields]
/// * [sourceVersion]
/// * [locationSource]
@BuiltValue()
abstract class AssetJourneyCustodyCompletenessDto
    implements
        Built<
          AssetJourneyCustodyCompletenessDto,
          AssetJourneyCustodyCompletenessDtoBuilder
        > {
  @BuiltValueField(wireName: r'rowsWithMissingFields')
  num get rowsWithMissingFields;

  @BuiltValueField(wireName: r'sourceVersion')
  String get sourceVersion;

  @BuiltValueField(wireName: r'locationSource')
  String get locationSource;

  AssetJourneyCustodyCompletenessDto._();

  factory AssetJourneyCustodyCompletenessDto([
    void updates(AssetJourneyCustodyCompletenessDtoBuilder b),
  ]) = _$AssetJourneyCustodyCompletenessDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AssetJourneyCustodyCompletenessDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AssetJourneyCustodyCompletenessDto> get serializer =>
      _$AssetJourneyCustodyCompletenessDtoSerializer();
}

class _$AssetJourneyCustodyCompletenessDtoSerializer
    implements PrimitiveSerializer<AssetJourneyCustodyCompletenessDto> {
  @override
  final Iterable<Type> types = const [
    AssetJourneyCustodyCompletenessDto,
    _$AssetJourneyCustodyCompletenessDto,
  ];

  @override
  final String wireName = r'AssetJourneyCustodyCompletenessDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AssetJourneyCustodyCompletenessDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'rowsWithMissingFields';
    yield serializers.serialize(
      object.rowsWithMissingFields,
      specifiedType: const FullType(num),
    );
    yield r'sourceVersion';
    yield serializers.serialize(
      object.sourceVersion,
      specifiedType: const FullType(String),
    );
    yield r'locationSource';
    yield serializers.serialize(
      object.locationSource,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AssetJourneyCustodyCompletenessDto object, {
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
    required AssetJourneyCustodyCompletenessDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'rowsWithMissingFields':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.rowsWithMissingFields = valueDes;
          break;
        case r'sourceVersion':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.sourceVersion = valueDes;
          break;
        case r'locationSource':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.locationSource = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AssetJourneyCustodyCompletenessDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AssetJourneyCustodyCompletenessDtoBuilder();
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
