//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'calculate_gpa_dto.g.dart';

/// CalculateGpaDto
///
/// Properties:
/// * [termId] - Restrict the calculation to one semester/term
/// * [gpaType] - GPA flavour to report
@BuiltValue()
abstract class CalculateGpaDto
    implements Built<CalculateGpaDto, CalculateGpaDtoBuilder> {
  /// Restrict the calculation to one semester/term
  @BuiltValueField(wireName: r'termId')
  String? get termId;

  /// GPA flavour to report
  @BuiltValueField(wireName: r'gpaType')
  CalculateGpaDtoGpaTypeEnum? get gpaType;
  // enum gpaTypeEnum {  term,  cumulative,  major,  };

  CalculateGpaDto._();

  factory CalculateGpaDto([void updates(CalculateGpaDtoBuilder b)]) =
      _$CalculateGpaDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CalculateGpaDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CalculateGpaDto> get serializer =>
      _$CalculateGpaDtoSerializer();
}

class _$CalculateGpaDtoSerializer
    implements PrimitiveSerializer<CalculateGpaDto> {
  @override
  final Iterable<Type> types = const [CalculateGpaDto, _$CalculateGpaDto];

  @override
  final String wireName = r'CalculateGpaDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CalculateGpaDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.termId != null) {
      yield r'termId';
      yield serializers.serialize(
        object.termId,
        specifiedType: const FullType(String),
      );
    }
    if (object.gpaType != null) {
      yield r'gpaType';
      yield serializers.serialize(
        object.gpaType,
        specifiedType: const FullType(CalculateGpaDtoGpaTypeEnum),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    CalculateGpaDto object, {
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
    required CalculateGpaDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'termId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.termId = valueDes;
          break;
        case r'gpaType':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(CalculateGpaDtoGpaTypeEnum),
                  )
                  as CalculateGpaDtoGpaTypeEnum;
          result.gpaType = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CalculateGpaDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CalculateGpaDtoBuilder();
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

class CalculateGpaDtoGpaTypeEnum extends EnumClass {
  /// GPA flavour to report
  @BuiltValueEnumConst(wireName: r'term')
  static const CalculateGpaDtoGpaTypeEnum term =
      _$calculateGpaDtoGpaTypeEnum_term;

  /// GPA flavour to report
  @BuiltValueEnumConst(wireName: r'cumulative')
  static const CalculateGpaDtoGpaTypeEnum cumulative =
      _$calculateGpaDtoGpaTypeEnum_cumulative;

  /// GPA flavour to report
  @BuiltValueEnumConst(wireName: r'major')
  static const CalculateGpaDtoGpaTypeEnum major =
      _$calculateGpaDtoGpaTypeEnum_major;

  static Serializer<CalculateGpaDtoGpaTypeEnum> get serializer =>
      _$calculateGpaDtoGpaTypeEnumSerializer;

  const CalculateGpaDtoGpaTypeEnum._(String name) : super(name);

  static BuiltSet<CalculateGpaDtoGpaTypeEnum> get values =>
      _$calculateGpaDtoGpaTypeEnumValues;
  static CalculateGpaDtoGpaTypeEnum valueOf(String name) =>
      _$calculateGpaDtoGpaTypeEnumValueOf(name);
}
