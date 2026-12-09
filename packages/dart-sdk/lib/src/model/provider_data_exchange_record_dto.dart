//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'provider_data_exchange_record_dto.g.dart';

/// ProviderDataExchangeRecordDto
///
/// Properties:
/// * [internalId] - BrightPath identifier of the record subject
/// * [recordDate] - School-local calendar date of the record
/// * [values] - Schema fields of the record
@BuiltValue()
abstract class ProviderDataExchangeRecordDto
    implements
        Built<
          ProviderDataExchangeRecordDto,
          ProviderDataExchangeRecordDtoBuilder
        > {
  /// BrightPath identifier of the record subject
  @BuiltValueField(wireName: r'internal_id')
  String get internalId;

  /// School-local calendar date of the record
  @BuiltValueField(wireName: r'record_date')
  String get recordDate;

  /// Schema fields of the record
  @BuiltValueField(wireName: r'values')
  BuiltMap<String, JsonObject?> get values;

  ProviderDataExchangeRecordDto._();

  factory ProviderDataExchangeRecordDto([
    void updates(ProviderDataExchangeRecordDtoBuilder b),
  ]) = _$ProviderDataExchangeRecordDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ProviderDataExchangeRecordDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ProviderDataExchangeRecordDto> get serializer =>
      _$ProviderDataExchangeRecordDtoSerializer();
}

class _$ProviderDataExchangeRecordDtoSerializer
    implements PrimitiveSerializer<ProviderDataExchangeRecordDto> {
  @override
  final Iterable<Type> types = const [
    ProviderDataExchangeRecordDto,
    _$ProviderDataExchangeRecordDto,
  ];

  @override
  final String wireName = r'ProviderDataExchangeRecordDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ProviderDataExchangeRecordDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'internal_id';
    yield serializers.serialize(
      object.internalId,
      specifiedType: const FullType(String),
    );
    yield r'record_date';
    yield serializers.serialize(
      object.recordDate,
      specifiedType: const FullType(String),
    );
    yield r'values';
    yield serializers.serialize(
      object.values,
      specifiedType: const FullType(BuiltMap, [
        FullType(String),
        FullType.nullable(JsonObject),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ProviderDataExchangeRecordDto object, {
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
    required ProviderDataExchangeRecordDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'internal_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.internalId = valueDes;
          break;
        case r'record_date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.recordDate = valueDes;
          break;
        case r'values':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltMap, [
                      FullType(String),
                      FullType.nullable(JsonObject),
                    ]),
                  )
                  as BuiltMap<String, JsonObject?>;
          result.values.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ProviderDataExchangeRecordDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ProviderDataExchangeRecordDtoBuilder();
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
