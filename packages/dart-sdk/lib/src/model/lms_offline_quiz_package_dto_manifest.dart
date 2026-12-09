//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_offline_quiz_package_dto_manifest.g.dart';

/// Partial feature 69 manifest; field wire types are not yet defined
///
/// Properties:
/// * [version]
/// * [hashes]
/// * [expiry]
@BuiltValue()
abstract class LmsOfflineQuizPackageDtoManifest
    implements
        Built<
          LmsOfflineQuizPackageDtoManifest,
          LmsOfflineQuizPackageDtoManifestBuilder
        > {
  @BuiltValueField(wireName: r'version')
  JsonObject? get version;

  @BuiltValueField(wireName: r'hashes')
  JsonObject? get hashes;

  @BuiltValueField(wireName: r'expiry')
  JsonObject? get expiry;

  LmsOfflineQuizPackageDtoManifest._();

  factory LmsOfflineQuizPackageDtoManifest([
    void updates(LmsOfflineQuizPackageDtoManifestBuilder b),
  ]) = _$LmsOfflineQuizPackageDtoManifest;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsOfflineQuizPackageDtoManifestBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsOfflineQuizPackageDtoManifest> get serializer =>
      _$LmsOfflineQuizPackageDtoManifestSerializer();
}

class _$LmsOfflineQuizPackageDtoManifestSerializer
    implements PrimitiveSerializer<LmsOfflineQuizPackageDtoManifest> {
  @override
  final Iterable<Type> types = const [
    LmsOfflineQuizPackageDtoManifest,
    _$LmsOfflineQuizPackageDtoManifest,
  ];

  @override
  final String wireName = r'LmsOfflineQuizPackageDtoManifest';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsOfflineQuizPackageDtoManifest object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'version';
    yield object.version == null
        ? null
        : serializers.serialize(
            object.version,
            specifiedType: const FullType.nullable(JsonObject),
          );
    yield r'hashes';
    yield object.hashes == null
        ? null
        : serializers.serialize(
            object.hashes,
            specifiedType: const FullType.nullable(JsonObject),
          );
    yield r'expiry';
    yield object.expiry == null
        ? null
        : serializers.serialize(
            object.expiry,
            specifiedType: const FullType.nullable(JsonObject),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    LmsOfflineQuizPackageDtoManifest object, {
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
    required LmsOfflineQuizPackageDtoManifestBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'version':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(JsonObject),
                  )
                  as JsonObject?;
          if (valueDes == null) continue;
          result.version = valueDes;
          break;
        case r'hashes':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(JsonObject),
                  )
                  as JsonObject?;
          if (valueDes == null) continue;
          result.hashes = valueDes;
          break;
        case r'expiry':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(JsonObject),
                  )
                  as JsonObject?;
          if (valueDes == null) continue;
          result.expiry = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LmsOfflineQuizPackageDtoManifest deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsOfflineQuizPackageDtoManifestBuilder();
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
