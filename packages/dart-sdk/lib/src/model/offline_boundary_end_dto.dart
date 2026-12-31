//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'offline_boundary_end_dto.g.dart';

/// OfflineBoundaryEndDto
///
/// Properties:
/// * [effectiveTo]
@BuiltValue()
abstract class OfflineBoundaryEndDto
    implements Built<OfflineBoundaryEndDto, OfflineBoundaryEndDtoBuilder> {
  @BuiltValueField(wireName: r'effective_to')
  DateTime get effectiveTo;

  OfflineBoundaryEndDto._();

  factory OfflineBoundaryEndDto(
      [void updates(OfflineBoundaryEndDtoBuilder b)]) = _$OfflineBoundaryEndDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(OfflineBoundaryEndDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<OfflineBoundaryEndDto> get serializer =>
      _$OfflineBoundaryEndDtoSerializer();
}

class _$OfflineBoundaryEndDtoSerializer
    implements PrimitiveSerializer<OfflineBoundaryEndDto> {
  @override
  final Iterable<Type> types = const [
    OfflineBoundaryEndDto,
    _$OfflineBoundaryEndDto
  ];

  @override
  final String wireName = r'OfflineBoundaryEndDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    OfflineBoundaryEndDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'effective_to';
    yield serializers.serialize(
      object.effectiveTo,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    OfflineBoundaryEndDto object, {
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
    required OfflineBoundaryEndDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'effective_to':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.effectiveTo = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  OfflineBoundaryEndDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = OfflineBoundaryEndDtoBuilder();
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
