//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'staff_work_leave_evidence_ref_dto.g.dart';

/// StaffWorkLeaveEvidenceRefDto
///
/// Properties:
/// * [category]
/// * [evidenceRef]
/// * [createdAt]
@BuiltValue()
abstract class StaffWorkLeaveEvidenceRefDto
    implements
        Built<
          StaffWorkLeaveEvidenceRefDto,
          StaffWorkLeaveEvidenceRefDtoBuilder
        > {
  @BuiltValueField(wireName: r'category')
  String get category;

  @BuiltValueField(wireName: r'evidence_ref')
  String get evidenceRef;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  StaffWorkLeaveEvidenceRefDto._();

  factory StaffWorkLeaveEvidenceRefDto([
    void updates(StaffWorkLeaveEvidenceRefDtoBuilder b),
  ]) = _$StaffWorkLeaveEvidenceRefDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(StaffWorkLeaveEvidenceRefDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<StaffWorkLeaveEvidenceRefDto> get serializer =>
      _$StaffWorkLeaveEvidenceRefDtoSerializer();
}

class _$StaffWorkLeaveEvidenceRefDtoSerializer
    implements PrimitiveSerializer<StaffWorkLeaveEvidenceRefDto> {
  @override
  final Iterable<Type> types = const [
    StaffWorkLeaveEvidenceRefDto,
    _$StaffWorkLeaveEvidenceRefDto,
  ];

  @override
  final String wireName = r'StaffWorkLeaveEvidenceRefDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    StaffWorkLeaveEvidenceRefDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'category';
    yield serializers.serialize(
      object.category,
      specifiedType: const FullType(String),
    );
    yield r'evidence_ref';
    yield serializers.serialize(
      object.evidenceRef,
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
    StaffWorkLeaveEvidenceRefDto object, {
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
    required StaffWorkLeaveEvidenceRefDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'category':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.category = valueDes;
          break;
        case r'evidence_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.evidenceRef = valueDes;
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
  StaffWorkLeaveEvidenceRefDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = StaffWorkLeaveEvidenceRefDtoBuilder();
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
