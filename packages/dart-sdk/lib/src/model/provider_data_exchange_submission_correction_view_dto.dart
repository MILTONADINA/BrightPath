//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'provider_data_exchange_submission_correction_view_dto.g.dart';

/// ProviderDataExchangeSubmissionCorrectionViewDto
///
/// Properties:
/// * [field]
/// * [reason]
/// * [schemaVersion]
/// * [internalId]
/// * [code]
@BuiltValue()
abstract class ProviderDataExchangeSubmissionCorrectionViewDto
    implements
        Built<
          ProviderDataExchangeSubmissionCorrectionViewDto,
          ProviderDataExchangeSubmissionCorrectionViewDtoBuilder
        > {
  @BuiltValueField(wireName: r'field')
  String get field;

  @BuiltValueField(wireName: r'reason')
  String get reason;

  @BuiltValueField(wireName: r'schemaVersion')
  String? get schemaVersion;

  @BuiltValueField(wireName: r'internalId')
  String? get internalId;

  @BuiltValueField(wireName: r'code')
  String? get code;

  ProviderDataExchangeSubmissionCorrectionViewDto._();

  factory ProviderDataExchangeSubmissionCorrectionViewDto([
    void updates(ProviderDataExchangeSubmissionCorrectionViewDtoBuilder b),
  ]) = _$ProviderDataExchangeSubmissionCorrectionViewDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
    ProviderDataExchangeSubmissionCorrectionViewDtoBuilder b,
  ) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ProviderDataExchangeSubmissionCorrectionViewDto>
  get serializer =>
      _$ProviderDataExchangeSubmissionCorrectionViewDtoSerializer();
}

class _$ProviderDataExchangeSubmissionCorrectionViewDtoSerializer
    implements
        PrimitiveSerializer<ProviderDataExchangeSubmissionCorrectionViewDto> {
  @override
  final Iterable<Type> types = const [
    ProviderDataExchangeSubmissionCorrectionViewDto,
    _$ProviderDataExchangeSubmissionCorrectionViewDto,
  ];

  @override
  final String wireName = r'ProviderDataExchangeSubmissionCorrectionViewDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ProviderDataExchangeSubmissionCorrectionViewDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'field';
    yield serializers.serialize(
      object.field,
      specifiedType: const FullType(String),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
    if (object.schemaVersion != null) {
      yield r'schemaVersion';
      yield serializers.serialize(
        object.schemaVersion,
        specifiedType: const FullType(String),
      );
    }
    if (object.internalId != null) {
      yield r'internalId';
      yield serializers.serialize(
        object.internalId,
        specifiedType: const FullType(String),
      );
    }
    if (object.code != null) {
      yield r'code';
      yield serializers.serialize(
        object.code,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    ProviderDataExchangeSubmissionCorrectionViewDto object, {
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
    required ProviderDataExchangeSubmissionCorrectionViewDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'field':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.field = valueDes;
          break;
        case r'reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reason = valueDes;
          break;
        case r'schemaVersion':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.schemaVersion = valueDes;
          break;
        case r'internalId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.internalId = valueDes;
          break;
        case r'code':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.code = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ProviderDataExchangeSubmissionCorrectionViewDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ProviderDataExchangeSubmissionCorrectionViewDtoBuilder();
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
