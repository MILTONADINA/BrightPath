//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/api_provider_observability_operation_verdict_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'api_provider_observability_evidence_page_dto.g.dart';

/// ApiProviderObservabilityEvidencePageDto
///
/// Properties:
/// * [data]
/// * [nextCursor]
/// * [artifactBound] - False when no current artifact binding is configured
/// * [activates] - The evaluator never approves or enables
@BuiltValue()
abstract class ApiProviderObservabilityEvidencePageDto
    implements
        Built<
          ApiProviderObservabilityEvidencePageDto,
          ApiProviderObservabilityEvidencePageDtoBuilder
        > {
  @BuiltValueField(wireName: r'data')
  BuiltList<ApiProviderObservabilityOperationVerdictDto> get data;

  @BuiltValueField(wireName: r'next_cursor')
  String? get nextCursor;

  /// False when no current artifact binding is configured
  @BuiltValueField(wireName: r'artifact_bound')
  bool get artifactBound;

  /// The evaluator never approves or enables
  @BuiltValueField(wireName: r'activates')
  bool get activates;

  ApiProviderObservabilityEvidencePageDto._();

  factory ApiProviderObservabilityEvidencePageDto([
    void updates(ApiProviderObservabilityEvidencePageDtoBuilder b),
  ]) = _$ApiProviderObservabilityEvidencePageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ApiProviderObservabilityEvidencePageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ApiProviderObservabilityEvidencePageDto> get serializer =>
      _$ApiProviderObservabilityEvidencePageDtoSerializer();
}

class _$ApiProviderObservabilityEvidencePageDtoSerializer
    implements PrimitiveSerializer<ApiProviderObservabilityEvidencePageDto> {
  @override
  final Iterable<Type> types = const [
    ApiProviderObservabilityEvidencePageDto,
    _$ApiProviderObservabilityEvidencePageDto,
  ];

  @override
  final String wireName = r'ApiProviderObservabilityEvidencePageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ApiProviderObservabilityEvidencePageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(BuiltList, [
        FullType(ApiProviderObservabilityOperationVerdictDto),
      ]),
    );
    if (object.nextCursor != null) {
      yield r'next_cursor';
      yield serializers.serialize(
        object.nextCursor,
        specifiedType: const FullType.nullable(String),
      );
    }
    yield r'artifact_bound';
    yield serializers.serialize(
      object.artifactBound,
      specifiedType: const FullType(bool),
    );
    yield r'activates';
    yield serializers.serialize(
      object.activates,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ApiProviderObservabilityEvidencePageDto object, {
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
    required ApiProviderObservabilityEvidencePageDtoBuilder result,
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
                      FullType(ApiProviderObservabilityOperationVerdictDto),
                    ]),
                  )
                  as BuiltList<ApiProviderObservabilityOperationVerdictDto>;
          result.data.replace(valueDes);
          break;
        case r'next_cursor':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.nextCursor = valueDes;
          break;
        case r'artifact_bound':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.artifactBound = valueDes;
          break;
        case r'activates':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.activates = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ApiProviderObservabilityEvidencePageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ApiProviderObservabilityEvidencePageDtoBuilder();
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
