//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'cohort_export_truncation_dto.g.dart';

/// CohortExportTruncationDto
///
/// Properties:
/// * [cohortRowCount]
/// * [renderedRowCount]
/// * [rowCap]
@BuiltValue()
abstract class CohortExportTruncationDto
    implements
        Built<CohortExportTruncationDto, CohortExportTruncationDtoBuilder> {
  @BuiltValueField(wireName: r'cohort_row_count')
  num get cohortRowCount;

  @BuiltValueField(wireName: r'rendered_row_count')
  num get renderedRowCount;

  @BuiltValueField(wireName: r'row_cap')
  num get rowCap;

  CohortExportTruncationDto._();

  factory CohortExportTruncationDto(
          [void updates(CohortExportTruncationDtoBuilder b)]) =
      _$CohortExportTruncationDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CohortExportTruncationDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CohortExportTruncationDto> get serializer =>
      _$CohortExportTruncationDtoSerializer();
}

class _$CohortExportTruncationDtoSerializer
    implements PrimitiveSerializer<CohortExportTruncationDto> {
  @override
  final Iterable<Type> types = const [
    CohortExportTruncationDto,
    _$CohortExportTruncationDto
  ];

  @override
  final String wireName = r'CohortExportTruncationDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CohortExportTruncationDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'cohort_row_count';
    yield serializers.serialize(
      object.cohortRowCount,
      specifiedType: const FullType(num),
    );
    yield r'rendered_row_count';
    yield serializers.serialize(
      object.renderedRowCount,
      specifiedType: const FullType(num),
    );
    yield r'row_cap';
    yield serializers.serialize(
      object.rowCap,
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CohortExportTruncationDto object, {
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
    required CohortExportTruncationDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'cohort_row_count':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.cohortRowCount = valueDes;
          break;
        case r'rendered_row_count':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.renderedRowCount = valueDes;
          break;
        case r'row_cap':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.rowCap = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CohortExportTruncationDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CohortExportTruncationDtoBuilder();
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
