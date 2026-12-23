//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'draft_kcse_result_dto.g.dart';

/// DraftKcseResultDto
///
/// Properties:
/// * [action]
/// * [studentId]
/// * [subjectId]
/// * [year]
/// * [meanScore]
/// * [grade]
/// * [points]
/// * [stream]
@BuiltValue()
abstract class DraftKcseResultDto
    implements Built<DraftKcseResultDto, DraftKcseResultDtoBuilder> {
  @BuiltValueField(wireName: r'action')
  DraftKcseResultDtoActionEnum get action;
  // enum actionEnum {  RECORD,  WITHDRAW,  };

  @BuiltValueField(wireName: r'studentId')
  String get studentId;

  @BuiltValueField(wireName: r'subjectId')
  String get subjectId;

  @BuiltValueField(wireName: r'year')
  num get year;

  @BuiltValueField(wireName: r'meanScore')
  num? get meanScore;

  @BuiltValueField(wireName: r'grade')
  String? get grade;

  @BuiltValueField(wireName: r'points')
  num? get points;

  @BuiltValueField(wireName: r'stream')
  String? get stream;

  DraftKcseResultDto._();

  factory DraftKcseResultDto([void updates(DraftKcseResultDtoBuilder b)]) =
      _$DraftKcseResultDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(DraftKcseResultDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<DraftKcseResultDto> get serializer =>
      _$DraftKcseResultDtoSerializer();
}

class _$DraftKcseResultDtoSerializer
    implements PrimitiveSerializer<DraftKcseResultDto> {
  @override
  final Iterable<Type> types = const [DraftKcseResultDto, _$DraftKcseResultDto];

  @override
  final String wireName = r'DraftKcseResultDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    DraftKcseResultDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'action';
    yield serializers.serialize(
      object.action,
      specifiedType: const FullType(DraftKcseResultDtoActionEnum),
    );
    yield r'studentId';
    yield serializers.serialize(
      object.studentId,
      specifiedType: const FullType(String),
    );
    yield r'subjectId';
    yield serializers.serialize(
      object.subjectId,
      specifiedType: const FullType(String),
    );
    yield r'year';
    yield serializers.serialize(
      object.year,
      specifiedType: const FullType(num),
    );
    if (object.meanScore != null) {
      yield r'meanScore';
      yield serializers.serialize(
        object.meanScore,
        specifiedType: const FullType(num),
      );
    }
    if (object.grade != null) {
      yield r'grade';
      yield serializers.serialize(
        object.grade,
        specifiedType: const FullType(String),
      );
    }
    if (object.points != null) {
      yield r'points';
      yield serializers.serialize(
        object.points,
        specifiedType: const FullType(num),
      );
    }
    if (object.stream != null) {
      yield r'stream';
      yield serializers.serialize(
        object.stream,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    DraftKcseResultDto object, {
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
    required DraftKcseResultDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'action':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DraftKcseResultDtoActionEnum),
          ) as DraftKcseResultDtoActionEnum;
          result.action = valueDes;
          break;
        case r'studentId':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.studentId = valueDes;
          break;
        case r'subjectId':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.subjectId = valueDes;
          break;
        case r'year':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.year = valueDes;
          break;
        case r'meanScore':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.meanScore = valueDes;
          break;
        case r'grade':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.grade = valueDes;
          break;
        case r'points':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.points = valueDes;
          break;
        case r'stream':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.stream = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  DraftKcseResultDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = DraftKcseResultDtoBuilder();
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

class DraftKcseResultDtoActionEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'RECORD')
  static const DraftKcseResultDtoActionEnum RECORD =
      _$draftKcseResultDtoActionEnum_RECORD;
  @BuiltValueEnumConst(wireName: r'WITHDRAW')
  static const DraftKcseResultDtoActionEnum WITHDRAW =
      _$draftKcseResultDtoActionEnum_WITHDRAW;

  static Serializer<DraftKcseResultDtoActionEnum> get serializer =>
      _$draftKcseResultDtoActionEnumSerializer;

  const DraftKcseResultDtoActionEnum._(String name) : super(name);

  static BuiltSet<DraftKcseResultDtoActionEnum> get values =>
      _$draftKcseResultDtoActionEnumValues;
  static DraftKcseResultDtoActionEnum valueOf(String name) =>
      _$draftKcseResultDtoActionEnumValueOf(name);
}
