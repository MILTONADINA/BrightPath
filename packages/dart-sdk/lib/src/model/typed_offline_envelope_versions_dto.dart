//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'typed_offline_envelope_versions_dto.g.dart';

/// TypedOfflineEnvelopeVersionsDto
///
/// Properties:
/// * [datasetVersion]
/// * [operationVersions]
@BuiltValue()
abstract class TypedOfflineEnvelopeVersionsDto
    implements
        Built<
          TypedOfflineEnvelopeVersionsDto,
          TypedOfflineEnvelopeVersionsDtoBuilder
        > {
  @BuiltValueField(wireName: r'dataset_version')
  String get datasetVersion;

  @BuiltValueField(wireName: r'operation_versions')
  BuiltList<String> get operationVersions;

  TypedOfflineEnvelopeVersionsDto._();

  factory TypedOfflineEnvelopeVersionsDto([
    void updates(TypedOfflineEnvelopeVersionsDtoBuilder b),
  ]) = _$TypedOfflineEnvelopeVersionsDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TypedOfflineEnvelopeVersionsDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TypedOfflineEnvelopeVersionsDto> get serializer =>
      _$TypedOfflineEnvelopeVersionsDtoSerializer();
}

class _$TypedOfflineEnvelopeVersionsDtoSerializer
    implements PrimitiveSerializer<TypedOfflineEnvelopeVersionsDto> {
  @override
  final Iterable<Type> types = const [
    TypedOfflineEnvelopeVersionsDto,
    _$TypedOfflineEnvelopeVersionsDto,
  ];

  @override
  final String wireName = r'TypedOfflineEnvelopeVersionsDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TypedOfflineEnvelopeVersionsDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'dataset_version';
    yield serializers.serialize(
      object.datasetVersion,
      specifiedType: const FullType(String),
    );
    yield r'operation_versions';
    yield serializers.serialize(
      object.operationVersions,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TypedOfflineEnvelopeVersionsDto object, {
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
    required TypedOfflineEnvelopeVersionsDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'dataset_version':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.datasetVersion = valueDes;
          break;
        case r'operation_versions':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.operationVersions.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TypedOfflineEnvelopeVersionsDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TypedOfflineEnvelopeVersionsDtoBuilder();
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
