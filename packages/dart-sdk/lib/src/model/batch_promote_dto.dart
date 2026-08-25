//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'batch_promote_dto.g.dart';

/// BatchPromoteDto
///
/// Properties:
/// * [enrollmentIds] - List of enrollment IDs to promote
/// * [toClassSectionId] - Target class section ID
/// * [toGradeLevelId] - Target grade level ID
/// * [academicYearId] - Academic year ID
@BuiltValue()
abstract class BatchPromoteDto
    implements Built<BatchPromoteDto, BatchPromoteDtoBuilder> {
  /// List of enrollment IDs to promote
  @BuiltValueField(wireName: r'enrollmentIds')
  BuiltList<String> get enrollmentIds;

  /// Target class section ID
  @BuiltValueField(wireName: r'toClassSectionId')
  String get toClassSectionId;

  /// Target grade level ID
  @BuiltValueField(wireName: r'toGradeLevelId')
  String get toGradeLevelId;

  /// Academic year ID
  @BuiltValueField(wireName: r'academicYearId')
  String get academicYearId;

  BatchPromoteDto._();

  factory BatchPromoteDto([void updates(BatchPromoteDtoBuilder b)]) =
      _$BatchPromoteDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(BatchPromoteDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<BatchPromoteDto> get serializer =>
      _$BatchPromoteDtoSerializer();
}

class _$BatchPromoteDtoSerializer
    implements PrimitiveSerializer<BatchPromoteDto> {
  @override
  final Iterable<Type> types = const [BatchPromoteDto, _$BatchPromoteDto];

  @override
  final String wireName = r'BatchPromoteDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    BatchPromoteDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'enrollmentIds';
    yield serializers.serialize(
      object.enrollmentIds,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'toClassSectionId';
    yield serializers.serialize(
      object.toClassSectionId,
      specifiedType: const FullType(String),
    );
    yield r'toGradeLevelId';
    yield serializers.serialize(
      object.toGradeLevelId,
      specifiedType: const FullType(String),
    );
    yield r'academicYearId';
    yield serializers.serialize(
      object.academicYearId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    BatchPromoteDto object, {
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
    required BatchPromoteDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'enrollmentIds':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.enrollmentIds.replace(valueDes);
          break;
        case r'toClassSectionId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.toClassSectionId = valueDes;
          break;
        case r'toGradeLevelId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.toGradeLevelId = valueDes;
          break;
        case r'academicYearId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.academicYearId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  BatchPromoteDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = BatchPromoteDtoBuilder();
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
