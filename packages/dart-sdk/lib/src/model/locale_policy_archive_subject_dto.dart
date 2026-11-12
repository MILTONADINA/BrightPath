//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'locale_policy_archive_subject_dto.g.dart';

/// LocalePolicyArchiveSubjectDto
///
/// Properties:
/// * [intentId]
/// * [baseVersionNo]
@BuiltValue()
abstract class LocalePolicyArchiveSubjectDto
    implements
        Built<
          LocalePolicyArchiveSubjectDto,
          LocalePolicyArchiveSubjectDtoBuilder
        > {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'base_version_no')
  num get baseVersionNo;

  LocalePolicyArchiveSubjectDto._();

  factory LocalePolicyArchiveSubjectDto([
    void updates(LocalePolicyArchiveSubjectDtoBuilder b),
  ]) = _$LocalePolicyArchiveSubjectDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LocalePolicyArchiveSubjectDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LocalePolicyArchiveSubjectDto> get serializer =>
      _$LocalePolicyArchiveSubjectDtoSerializer();
}

class _$LocalePolicyArchiveSubjectDtoSerializer
    implements PrimitiveSerializer<LocalePolicyArchiveSubjectDto> {
  @override
  final Iterable<Type> types = const [
    LocalePolicyArchiveSubjectDto,
    _$LocalePolicyArchiveSubjectDto,
  ];

  @override
  final String wireName = r'LocalePolicyArchiveSubjectDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LocalePolicyArchiveSubjectDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'base_version_no';
    yield serializers.serialize(
      object.baseVersionNo,
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LocalePolicyArchiveSubjectDto object, {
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
    required LocalePolicyArchiveSubjectDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.intentId = valueDes;
          break;
        case r'base_version_no':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.baseVersionNo = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LocalePolicyArchiveSubjectDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LocalePolicyArchiveSubjectDtoBuilder();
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
