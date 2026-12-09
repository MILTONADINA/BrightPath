//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/grading_scale_rounding_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'result_mapping_row_response_dto.g.dart';

/// ResultMappingRowResponseDto
///
/// Properties:
/// * [id]
/// * [tenantId]
/// * [gradeId]
/// * [versionNo]
/// * [intentId]
/// * [scaleVersionId]
/// * [sourceMarks] - Decimal(6,2) as a JSON string
/// * [sourceMaxMarks]
/// * [sourcePercent] - Exact decimal as a JSON string
/// * [unit]
/// * [label]
/// * [points] - Decimal(10,4) as a JSON string
/// * [roundingApplied]
/// * [supersedes]
/// * [createdBy]
/// * [createdAt]
@BuiltValue()
abstract class ResultMappingRowResponseDto
    implements
        Built<ResultMappingRowResponseDto, ResultMappingRowResponseDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'tenant_id')
  String get tenantId;

  @BuiltValueField(wireName: r'grade_id')
  String get gradeId;

  @BuiltValueField(wireName: r'version_no')
  num get versionNo;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'scale_version_id')
  String get scaleVersionId;

  /// Decimal(6,2) as a JSON string
  @BuiltValueField(wireName: r'source_marks')
  String get sourceMarks;

  @BuiltValueField(wireName: r'source_max_marks')
  num get sourceMaxMarks;

  /// Exact decimal as a JSON string
  @BuiltValueField(wireName: r'source_percent')
  String get sourcePercent;

  @BuiltValueField(wireName: r'unit')
  String get unit;

  @BuiltValueField(wireName: r'label')
  String get label;

  /// Decimal(10,4) as a JSON string
  @BuiltValueField(wireName: r'points')
  String get points;

  @BuiltValueField(wireName: r'rounding_applied')
  GradingScaleRoundingDto? get roundingApplied;

  @BuiltValueField(wireName: r'supersedes')
  String? get supersedes;

  @BuiltValueField(wireName: r'created_by')
  String get createdBy;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  ResultMappingRowResponseDto._();

  factory ResultMappingRowResponseDto([
    void updates(ResultMappingRowResponseDtoBuilder b),
  ]) = _$ResultMappingRowResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ResultMappingRowResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ResultMappingRowResponseDto> get serializer =>
      _$ResultMappingRowResponseDtoSerializer();
}

class _$ResultMappingRowResponseDtoSerializer
    implements PrimitiveSerializer<ResultMappingRowResponseDto> {
  @override
  final Iterable<Type> types = const [
    ResultMappingRowResponseDto,
    _$ResultMappingRowResponseDto,
  ];

  @override
  final String wireName = r'ResultMappingRowResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ResultMappingRowResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'tenant_id';
    yield serializers.serialize(
      object.tenantId,
      specifiedType: const FullType(String),
    );
    yield r'grade_id';
    yield serializers.serialize(
      object.gradeId,
      specifiedType: const FullType(String),
    );
    yield r'version_no';
    yield serializers.serialize(
      object.versionNo,
      specifiedType: const FullType(num),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'scale_version_id';
    yield serializers.serialize(
      object.scaleVersionId,
      specifiedType: const FullType(String),
    );
    yield r'source_marks';
    yield serializers.serialize(
      object.sourceMarks,
      specifiedType: const FullType(String),
    );
    yield r'source_max_marks';
    yield serializers.serialize(
      object.sourceMaxMarks,
      specifiedType: const FullType(num),
    );
    yield r'source_percent';
    yield serializers.serialize(
      object.sourcePercent,
      specifiedType: const FullType(String),
    );
    yield r'unit';
    yield serializers.serialize(
      object.unit,
      specifiedType: const FullType(String),
    );
    yield r'label';
    yield serializers.serialize(
      object.label,
      specifiedType: const FullType(String),
    );
    yield r'points';
    yield serializers.serialize(
      object.points,
      specifiedType: const FullType(String),
    );
    yield r'rounding_applied';
    yield object.roundingApplied == null
        ? null
        : serializers.serialize(
            object.roundingApplied,
            specifiedType: const FullType.nullable(GradingScaleRoundingDto),
          );
    yield r'supersedes';
    yield object.supersedes == null
        ? null
        : serializers.serialize(
            object.supersedes,
            specifiedType: const FullType.nullable(String),
          );
    yield r'created_by';
    yield serializers.serialize(
      object.createdBy,
      specifiedType: const FullType(String),
    );
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ResultMappingRowResponseDto object, {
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
    required ResultMappingRowResponseDtoBuilder result,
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
        case r'tenant_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.tenantId = valueDes;
          break;
        case r'grade_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.gradeId = valueDes;
          break;
        case r'version_no':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.versionNo = valueDes;
          break;
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        case r'scale_version_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.scaleVersionId = valueDes;
          break;
        case r'source_marks':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.sourceMarks = valueDes;
          break;
        case r'source_max_marks':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.sourceMaxMarks = valueDes;
          break;
        case r'source_percent':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.sourcePercent = valueDes;
          break;
        case r'unit':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.unit = valueDes;
          break;
        case r'label':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.label = valueDes;
          break;
        case r'points':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.points = valueDes;
          break;
        case r'rounding_applied':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(
                      GradingScaleRoundingDto,
                    ),
                  )
                  as GradingScaleRoundingDto?;
          if (valueDes == null) continue;
          result.roundingApplied.replace(valueDes);
          break;
        case r'supersedes':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.supersedes = valueDes;
          break;
        case r'created_by':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.createdBy = valueDes;
          break;
        case r'created_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.createdAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ResultMappingRowResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ResultMappingRowResponseDtoBuilder();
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
