//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'api_provider_observability_signal_series_dto.g.dart';

/// ApiProviderObservabilitySignalSeriesDto
///
/// Properties:
/// * [name]
/// * [labels]
/// * [count]
/// * [sum]
/// * [max]
/// * [owner]
/// * [runbook]
@BuiltValue()
abstract class ApiProviderObservabilitySignalSeriesDto
    implements
        Built<
          ApiProviderObservabilitySignalSeriesDto,
          ApiProviderObservabilitySignalSeriesDtoBuilder
        > {
  @BuiltValueField(wireName: r'name')
  String get name;

  @BuiltValueField(wireName: r'labels')
  BuiltMap<String, String> get labels;

  @BuiltValueField(wireName: r'count')
  num get count;

  @BuiltValueField(wireName: r'sum')
  num get sum;

  @BuiltValueField(wireName: r'max')
  num get max;

  @BuiltValueField(wireName: r'owner')
  String get owner;

  @BuiltValueField(wireName: r'runbook')
  String get runbook;

  ApiProviderObservabilitySignalSeriesDto._();

  factory ApiProviderObservabilitySignalSeriesDto([
    void updates(ApiProviderObservabilitySignalSeriesDtoBuilder b),
  ]) = _$ApiProviderObservabilitySignalSeriesDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ApiProviderObservabilitySignalSeriesDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ApiProviderObservabilitySignalSeriesDto> get serializer =>
      _$ApiProviderObservabilitySignalSeriesDtoSerializer();
}

class _$ApiProviderObservabilitySignalSeriesDtoSerializer
    implements PrimitiveSerializer<ApiProviderObservabilitySignalSeriesDto> {
  @override
  final Iterable<Type> types = const [
    ApiProviderObservabilitySignalSeriesDto,
    _$ApiProviderObservabilitySignalSeriesDto,
  ];

  @override
  final String wireName = r'ApiProviderObservabilitySignalSeriesDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ApiProviderObservabilitySignalSeriesDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'name';
    yield serializers.serialize(
      object.name,
      specifiedType: const FullType(String),
    );
    yield r'labels';
    yield serializers.serialize(
      object.labels,
      specifiedType: const FullType(BuiltMap, [
        FullType(String),
        FullType(String),
      ]),
    );
    yield r'count';
    yield serializers.serialize(
      object.count,
      specifiedType: const FullType(num),
    );
    yield r'sum';
    yield serializers.serialize(object.sum, specifiedType: const FullType(num));
    yield r'max';
    yield serializers.serialize(object.max, specifiedType: const FullType(num));
    yield r'owner';
    yield serializers.serialize(
      object.owner,
      specifiedType: const FullType(String),
    );
    yield r'runbook';
    yield serializers.serialize(
      object.runbook,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ApiProviderObservabilitySignalSeriesDto object, {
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
    required ApiProviderObservabilitySignalSeriesDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.name = valueDes;
          break;
        case r'labels':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltMap, [
                      FullType(String),
                      FullType(String),
                    ]),
                  )
                  as BuiltMap<String, String>;
          result.labels.replace(valueDes);
          break;
        case r'count':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.count = valueDes;
          break;
        case r'sum':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.sum = valueDes;
          break;
        case r'max':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.max = valueDes;
          break;
        case r'owner':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.owner = valueDes;
          break;
        case r'runbook':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.runbook = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ApiProviderObservabilitySignalSeriesDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ApiProviderObservabilitySignalSeriesDtoBuilder();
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
