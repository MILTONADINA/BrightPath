//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'backup_restore_effect_bucket_dto.g.dart';

/// BackupRestoreEffectBucketDto
///
/// Properties:
/// * [count]
/// * [keys] - Original idempotency identities of the effects in this bucket
@BuiltValue()
abstract class BackupRestoreEffectBucketDto
    implements
        Built<
          BackupRestoreEffectBucketDto,
          BackupRestoreEffectBucketDtoBuilder
        > {
  @BuiltValueField(wireName: r'count')
  num get count;

  /// Original idempotency identities of the effects in this bucket
  @BuiltValueField(wireName: r'keys')
  BuiltList<String> get keys;

  BackupRestoreEffectBucketDto._();

  factory BackupRestoreEffectBucketDto([
    void updates(BackupRestoreEffectBucketDtoBuilder b),
  ]) = _$BackupRestoreEffectBucketDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(BackupRestoreEffectBucketDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<BackupRestoreEffectBucketDto> get serializer =>
      _$BackupRestoreEffectBucketDtoSerializer();
}

class _$BackupRestoreEffectBucketDtoSerializer
    implements PrimitiveSerializer<BackupRestoreEffectBucketDto> {
  @override
  final Iterable<Type> types = const [
    BackupRestoreEffectBucketDto,
    _$BackupRestoreEffectBucketDto,
  ];

  @override
  final String wireName = r'BackupRestoreEffectBucketDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    BackupRestoreEffectBucketDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'count';
    yield serializers.serialize(
      object.count,
      specifiedType: const FullType(num),
    );
    yield r'keys';
    yield serializers.serialize(
      object.keys,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    BackupRestoreEffectBucketDto object, {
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
    required BackupRestoreEffectBucketDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'count':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.count = valueDes;
          break;
        case r'keys':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.keys.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  BackupRestoreEffectBucketDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = BackupRestoreEffectBucketDtoBuilder();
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
