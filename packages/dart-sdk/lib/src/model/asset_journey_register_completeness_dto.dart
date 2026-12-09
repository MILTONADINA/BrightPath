//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'asset_journey_register_completeness_dto.g.dart';

/// AssetJourneyRegisterCompletenessDto
///
/// Properties:
/// * [rowsWithMissingFields]
/// * [sourceVersion]
@BuiltValue()
abstract class AssetJourneyRegisterCompletenessDto
    implements
        Built<
          AssetJourneyRegisterCompletenessDto,
          AssetJourneyRegisterCompletenessDtoBuilder
        > {
  @BuiltValueField(wireName: r'rowsWithMissingFields')
  int get rowsWithMissingFields;

  @BuiltValueField(wireName: r'sourceVersion')
  String get sourceVersion;

  AssetJourneyRegisterCompletenessDto._();

  factory AssetJourneyRegisterCompletenessDto([
    void updates(AssetJourneyRegisterCompletenessDtoBuilder b),
  ]) = _$AssetJourneyRegisterCompletenessDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AssetJourneyRegisterCompletenessDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AssetJourneyRegisterCompletenessDto> get serializer =>
      _$AssetJourneyRegisterCompletenessDtoSerializer();
}

class _$AssetJourneyRegisterCompletenessDtoSerializer
    implements PrimitiveSerializer<AssetJourneyRegisterCompletenessDto> {
  @override
  final Iterable<Type> types = const [
    AssetJourneyRegisterCompletenessDto,
    _$AssetJourneyRegisterCompletenessDto,
  ];

  @override
  final String wireName = r'AssetJourneyRegisterCompletenessDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AssetJourneyRegisterCompletenessDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'rowsWithMissingFields';
    yield serializers.serialize(
      object.rowsWithMissingFields,
      specifiedType: const FullType(int),
    );
    yield r'sourceVersion';
    yield serializers.serialize(
      object.sourceVersion,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AssetJourneyRegisterCompletenessDto object, {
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
    required AssetJourneyRegisterCompletenessDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'rowsWithMissingFields':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AssetJourneyRegisterCompletenessDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AssetJourneyRegisterCompletenessDtoBuilder();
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
