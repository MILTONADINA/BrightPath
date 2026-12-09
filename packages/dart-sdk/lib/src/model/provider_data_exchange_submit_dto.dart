//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/provider_data_exchange_record_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'provider_data_exchange_submit_dto.g.dart';

/// ProviderDataExchangeSubmitDto
///
/// Properties:
/// * [intentId] - Client intent; a replay returns the original submission
/// * [connection]
/// * [schemaVersion]
/// * [purpose]
/// * [correctsSubmissionId] - The submission this one corrects (a correction is a new submission)
/// * [records]
@BuiltValue()
abstract class ProviderDataExchangeSubmitDto
    implements
        Built<
          ProviderDataExchangeSubmitDto,
          ProviderDataExchangeSubmitDtoBuilder
        > {
  /// Client intent; a replay returns the original submission
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'connection')
  String get connection;

  @BuiltValueField(wireName: r'schema_version')
  String get schemaVersion;

  @BuiltValueField(wireName: r'purpose')
  String get purpose;

  /// The submission this one corrects (a correction is a new submission)
  @BuiltValueField(wireName: r'corrects_submission_id')
  String? get correctsSubmissionId;

  @BuiltValueField(wireName: r'records')
  BuiltList<ProviderDataExchangeRecordDto> get records;

  ProviderDataExchangeSubmitDto._();

  factory ProviderDataExchangeSubmitDto([
    void updates(ProviderDataExchangeSubmitDtoBuilder b),
  ]) = _$ProviderDataExchangeSubmitDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ProviderDataExchangeSubmitDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ProviderDataExchangeSubmitDto> get serializer =>
      _$ProviderDataExchangeSubmitDtoSerializer();
}

class _$ProviderDataExchangeSubmitDtoSerializer
    implements PrimitiveSerializer<ProviderDataExchangeSubmitDto> {
  @override
  final Iterable<Type> types = const [
    ProviderDataExchangeSubmitDto,
    _$ProviderDataExchangeSubmitDto,
  ];

  @override
  final String wireName = r'ProviderDataExchangeSubmitDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ProviderDataExchangeSubmitDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'connection';
    yield serializers.serialize(
      object.connection,
      specifiedType: const FullType(String),
    );
    yield r'schema_version';
    yield serializers.serialize(
      object.schemaVersion,
      specifiedType: const FullType(String),
    );
    yield r'purpose';
    yield serializers.serialize(
      object.purpose,
      specifiedType: const FullType(String),
    );
    if (object.correctsSubmissionId != null) {
      yield r'corrects_submission_id';
      yield serializers.serialize(
        object.correctsSubmissionId,
        specifiedType: const FullType(String),
      );
    }
    yield r'records';
    yield serializers.serialize(
      object.records,
      specifiedType: const FullType(BuiltList, [
        FullType(ProviderDataExchangeRecordDto),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ProviderDataExchangeSubmitDto object, {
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
    required ProviderDataExchangeSubmitDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        case r'connection':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.connection = valueDes;
          break;
        case r'schema_version':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.schemaVersion = valueDes;
          break;
        case r'purpose':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.purpose = valueDes;
          break;
        case r'corrects_submission_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.correctsSubmissionId = valueDes;
          break;
        case r'records':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(ProviderDataExchangeRecordDto),
                    ]),
                  )
                  as BuiltList<ProviderDataExchangeRecordDto>;
          result.records.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ProviderDataExchangeSubmitDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ProviderDataExchangeSubmitDtoBuilder();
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
