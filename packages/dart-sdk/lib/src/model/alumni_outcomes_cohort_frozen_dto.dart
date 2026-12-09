//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_outcomes_cohort_frozen_dto.g.dart';

/// AlumniOutcomesCohortFrozenDto
///
/// Properties:
/// * [id]
/// * [rowCount]
/// * [memberDigest] - Digest of the frozen members
@BuiltValue()
abstract class AlumniOutcomesCohortFrozenDto
    implements
        Built<
          AlumniOutcomesCohortFrozenDto,
          AlumniOutcomesCohortFrozenDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'row_count')
  int get rowCount;

  /// Digest of the frozen members
  @BuiltValueField(wireName: r'member_digest')
  String get memberDigest;

  AlumniOutcomesCohortFrozenDto._();

  factory AlumniOutcomesCohortFrozenDto([
    void updates(AlumniOutcomesCohortFrozenDtoBuilder b),
  ]) = _$AlumniOutcomesCohortFrozenDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AlumniOutcomesCohortFrozenDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniOutcomesCohortFrozenDto> get serializer =>
      _$AlumniOutcomesCohortFrozenDtoSerializer();
}

class _$AlumniOutcomesCohortFrozenDtoSerializer
    implements PrimitiveSerializer<AlumniOutcomesCohortFrozenDto> {
  @override
  final Iterable<Type> types = const [
    AlumniOutcomesCohortFrozenDto,
    _$AlumniOutcomesCohortFrozenDto,
  ];

  @override
  final String wireName = r'AlumniOutcomesCohortFrozenDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniOutcomesCohortFrozenDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'row_count';
    yield serializers.serialize(
      object.rowCount,
      specifiedType: const FullType(int),
    );
    yield r'member_digest';
    yield serializers.serialize(
      object.memberDigest,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AlumniOutcomesCohortFrozenDto object, {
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
    required AlumniOutcomesCohortFrozenDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.id = valueDes;
          break;
        case r'row_count':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.rowCount = valueDes;
          break;
        case r'member_digest':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.memberDigest = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AlumniOutcomesCohortFrozenDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniOutcomesCohortFrozenDtoBuilder();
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
