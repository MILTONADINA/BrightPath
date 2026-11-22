//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// OpenAPI Generator 7.20.0 conservatively imports collection/JSON helpers
// for schemas that do not always use them. Generated sources stay strict for
// every behavioral diagnostic while acknowledging those generator-owned
// imports.
// ignore_for_file: unused_element, unused_import
import 'package:built_collection/built_collection.dart';

import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'commit_mark_dto.g.dart';

/// CommitMarkDto
///
/// Properties:
/// * [learnerId]
/// * [status]
@BuiltValue()
abstract class CommitMarkDto
    implements Built<CommitMarkDto, CommitMarkDtoBuilder> {
  @BuiltValueField(wireName: r'learner_id')
  String get learnerId;

  @BuiltValueField(wireName: r'status')
  CommitMarkDtoStatusEnum get status;
  // enum statusEnum {  PRESENT,  ABSENT,  EXCUSED,  };

  CommitMarkDto._();

  factory CommitMarkDto([void updates(CommitMarkDtoBuilder b)]) =
      _$CommitMarkDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CommitMarkDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CommitMarkDto> get serializer =>
      _$CommitMarkDtoSerializer();
}

class _$CommitMarkDtoSerializer implements PrimitiveSerializer<CommitMarkDto> {
  @override
  final Iterable<Type> types = const [CommitMarkDto, _$CommitMarkDto];

  @override
  final String wireName = r'CommitMarkDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CommitMarkDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'learner_id';
    yield serializers.serialize(
      object.learnerId,
      specifiedType: const FullType(String),
    );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(CommitMarkDtoStatusEnum),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CommitMarkDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(serializers, object,
            specifiedType: specifiedType)
        .toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required CommitMarkDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'learner_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.learnerId = valueDes;
          break;
        case r'status':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(CommitMarkDtoStatusEnum),
          ) as CommitMarkDtoStatusEnum;
          result.status = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CommitMarkDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CommitMarkDtoBuilder();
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

class CommitMarkDtoStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'PRESENT')
  static const CommitMarkDtoStatusEnum PRESENT =
      _$commitMarkDtoStatusEnum_PRESENT;
  @BuiltValueEnumConst(wireName: r'ABSENT')
  static const CommitMarkDtoStatusEnum ABSENT =
      _$commitMarkDtoStatusEnum_ABSENT;
  @BuiltValueEnumConst(wireName: r'EXCUSED')
  static const CommitMarkDtoStatusEnum EXCUSED =
      _$commitMarkDtoStatusEnum_EXCUSED;

  static Serializer<CommitMarkDtoStatusEnum> get serializer =>
      _$commitMarkDtoStatusEnumSerializer;

  const CommitMarkDtoStatusEnum._(String name) : super(name);

  static BuiltSet<CommitMarkDtoStatusEnum> get values =>
      _$commitMarkDtoStatusEnumValues;
  static CommitMarkDtoStatusEnum valueOf(String name) =>
      _$commitMarkDtoStatusEnumValueOf(name);
}
