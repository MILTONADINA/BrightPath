//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'record_boundary_calendar_draft_error_dto.g.dart';

/// RecordBoundaryCalendarDraftErrorDto
///
/// Properties:
/// * [code]
/// * [termNo]
/// * [otherTermNo] - The second term of a TERMS_OVERLAP pair
@BuiltValue()
abstract class RecordBoundaryCalendarDraftErrorDto
    implements
        Built<
          RecordBoundaryCalendarDraftErrorDto,
          RecordBoundaryCalendarDraftErrorDtoBuilder
        > {
  @BuiltValueField(wireName: r'code')
  RecordBoundaryCalendarDraftErrorDtoCodeEnum get code;
  // enum codeEnum {  NO_TERMS,  TERM_NO_DUPLICATE,  TERM_DATES_REVERSED,  TERM_OUTSIDE_YEAR,  TERMS_OVERLAP,  };

  @BuiltValueField(wireName: r'term_no')
  int? get termNo;

  /// The second term of a TERMS_OVERLAP pair
  @BuiltValueField(wireName: r'other_term_no')
  int? get otherTermNo;

  RecordBoundaryCalendarDraftErrorDto._();

  factory RecordBoundaryCalendarDraftErrorDto([
    void updates(RecordBoundaryCalendarDraftErrorDtoBuilder b),
  ]) = _$RecordBoundaryCalendarDraftErrorDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RecordBoundaryCalendarDraftErrorDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RecordBoundaryCalendarDraftErrorDto> get serializer =>
      _$RecordBoundaryCalendarDraftErrorDtoSerializer();
}

class _$RecordBoundaryCalendarDraftErrorDtoSerializer
    implements PrimitiveSerializer<RecordBoundaryCalendarDraftErrorDto> {
  @override
  final Iterable<Type> types = const [
    RecordBoundaryCalendarDraftErrorDto,
    _$RecordBoundaryCalendarDraftErrorDto,
  ];

  @override
  final String wireName = r'RecordBoundaryCalendarDraftErrorDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RecordBoundaryCalendarDraftErrorDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'code';
    yield serializers.serialize(
      object.code,
      specifiedType: const FullType(
        RecordBoundaryCalendarDraftErrorDtoCodeEnum,
      ),
    );
    yield r'term_no';
    yield object.termNo == null
        ? null
        : serializers.serialize(
            object.termNo,
            specifiedType: const FullType.nullable(int),
          );
    if (object.otherTermNo != null) {
      yield r'other_term_no';
      yield serializers.serialize(
        object.otherTermNo,
        specifiedType: const FullType(int),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    RecordBoundaryCalendarDraftErrorDto object, {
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
    required RecordBoundaryCalendarDraftErrorDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'code':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      RecordBoundaryCalendarDraftErrorDtoCodeEnum,
                    ),
                  )
                  as RecordBoundaryCalendarDraftErrorDtoCodeEnum;
          result.code = valueDes;
          break;
        case r'term_no':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(int),
                  )
                  as int?;
          if (valueDes == null) continue;
          result.termNo = valueDes;
          break;
        case r'other_term_no':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.otherTermNo = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RecordBoundaryCalendarDraftErrorDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RecordBoundaryCalendarDraftErrorDtoBuilder();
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

class RecordBoundaryCalendarDraftErrorDtoCodeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'NO_TERMS')
  static const RecordBoundaryCalendarDraftErrorDtoCodeEnum NO_TERMS =
      _$recordBoundaryCalendarDraftErrorDtoCodeEnum_NO_TERMS;
  @BuiltValueEnumConst(wireName: r'TERM_NO_DUPLICATE')
  static const RecordBoundaryCalendarDraftErrorDtoCodeEnum TERM_NO_DUPLICATE =
      _$recordBoundaryCalendarDraftErrorDtoCodeEnum_TERM_NO_DUPLICATE;
  @BuiltValueEnumConst(wireName: r'TERM_DATES_REVERSED')
  static const RecordBoundaryCalendarDraftErrorDtoCodeEnum TERM_DATES_REVERSED =
      _$recordBoundaryCalendarDraftErrorDtoCodeEnum_TERM_DATES_REVERSED;
  @BuiltValueEnumConst(wireName: r'TERM_OUTSIDE_YEAR')
  static const RecordBoundaryCalendarDraftErrorDtoCodeEnum TERM_OUTSIDE_YEAR =
      _$recordBoundaryCalendarDraftErrorDtoCodeEnum_TERM_OUTSIDE_YEAR;
  @BuiltValueEnumConst(wireName: r'TERMS_OVERLAP')
  static const RecordBoundaryCalendarDraftErrorDtoCodeEnum TERMS_OVERLAP =
      _$recordBoundaryCalendarDraftErrorDtoCodeEnum_TERMS_OVERLAP;

  static Serializer<RecordBoundaryCalendarDraftErrorDtoCodeEnum>
  get serializer => _$recordBoundaryCalendarDraftErrorDtoCodeEnumSerializer;

  const RecordBoundaryCalendarDraftErrorDtoCodeEnum._(String name)
    : super(name);

  static BuiltSet<RecordBoundaryCalendarDraftErrorDtoCodeEnum> get values =>
      _$recordBoundaryCalendarDraftErrorDtoCodeEnumValues;
  static RecordBoundaryCalendarDraftErrorDtoCodeEnum valueOf(String name) =>
      _$recordBoundaryCalendarDraftErrorDtoCodeEnumValueOf(name);
}
