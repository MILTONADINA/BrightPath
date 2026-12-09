//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/lms_offline_quiz_package_dto_manifest.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_offline_quiz_package_dto.g.dart';

/// LmsOfflineQuizPackageDto
///
/// Properties:
/// * [manifest]
@BuiltValue()
abstract class LmsOfflineQuizPackageDto
    implements
        Built<LmsOfflineQuizPackageDto, LmsOfflineQuizPackageDtoBuilder> {
  @BuiltValueField(wireName: r'manifest')
  LmsOfflineQuizPackageDtoManifest? get manifest;

  LmsOfflineQuizPackageDto._();

  factory LmsOfflineQuizPackageDto([
    void updates(LmsOfflineQuizPackageDtoBuilder b),
  ]) = _$LmsOfflineQuizPackageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsOfflineQuizPackageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsOfflineQuizPackageDto> get serializer =>
      _$LmsOfflineQuizPackageDtoSerializer();
}

class _$LmsOfflineQuizPackageDtoSerializer
    implements PrimitiveSerializer<LmsOfflineQuizPackageDto> {
  @override
  final Iterable<Type> types = const [
    LmsOfflineQuizPackageDto,
    _$LmsOfflineQuizPackageDto,
  ];

  @override
  final String wireName = r'LmsOfflineQuizPackageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsOfflineQuizPackageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.manifest != null) {
      yield r'manifest';
      yield serializers.serialize(
        object.manifest,
        specifiedType: const FullType(LmsOfflineQuizPackageDtoManifest),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    LmsOfflineQuizPackageDto object, {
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
    required LmsOfflineQuizPackageDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'manifest':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      LmsOfflineQuizPackageDtoManifest,
                    ),
                  )
                  as LmsOfflineQuizPackageDtoManifest;
          result.manifest.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LmsOfflineQuizPackageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsOfflineQuizPackageDtoBuilder();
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
