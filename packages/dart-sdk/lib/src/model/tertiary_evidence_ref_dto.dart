//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tertiary_evidence_ref_dto.g.dart';

/// TertiaryEvidenceRefDto
///
/// Properties:
/// * [evidenceId]
/// * [kind]
/// * [sha256] - SHA-256 of the exact evidence bytes (lowercase hex)
/// * [fields]
@BuiltValue()
abstract class TertiaryEvidenceRefDto
    implements Built<TertiaryEvidenceRefDto, TertiaryEvidenceRefDtoBuilder> {
  @BuiltValueField(wireName: r'evidence_id')
  String get evidenceId;

  @BuiltValueField(wireName: r'kind')
  String get kind;

  /// SHA-256 of the exact evidence bytes (lowercase hex)
  @BuiltValueField(wireName: r'sha256')
  String get sha256;

  @BuiltValueField(wireName: r'fields')
  BuiltMap<String, JsonObject?> get fields;

  TertiaryEvidenceRefDto._();

  factory TertiaryEvidenceRefDto([
    void updates(TertiaryEvidenceRefDtoBuilder b),
  ]) = _$TertiaryEvidenceRefDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TertiaryEvidenceRefDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TertiaryEvidenceRefDto> get serializer =>
      _$TertiaryEvidenceRefDtoSerializer();
}

class _$TertiaryEvidenceRefDtoSerializer
    implements PrimitiveSerializer<TertiaryEvidenceRefDto> {
  @override
  final Iterable<Type> types = const [
    TertiaryEvidenceRefDto,
    _$TertiaryEvidenceRefDto,
  ];

  @override
  final String wireName = r'TertiaryEvidenceRefDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TertiaryEvidenceRefDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'evidence_id';
    yield serializers.serialize(
      object.evidenceId,
      specifiedType: const FullType(String),
    );
    yield r'kind';
    yield serializers.serialize(
      object.kind,
      specifiedType: const FullType(String),
    );
    yield r'sha256';
    yield serializers.serialize(
      object.sha256,
      specifiedType: const FullType(String),
    );
    yield r'fields';
    yield serializers.serialize(
      object.fields,
      specifiedType: const FullType(BuiltMap, [
        FullType(String),
        FullType.nullable(JsonObject),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TertiaryEvidenceRefDto object, {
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
    required TertiaryEvidenceRefDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'evidence_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.evidenceId = valueDes;
          break;
        case r'kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.kind = valueDes;
          break;
        case r'sha256':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.sha256 = valueDes;
          break;
        case r'fields':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltMap, [
                      FullType(String),
                      FullType.nullable(JsonObject),
                    ]),
                  )
                  as BuiltMap<String, JsonObject?>;
          result.fields.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TertiaryEvidenceRefDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TertiaryEvidenceRefDtoBuilder();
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
