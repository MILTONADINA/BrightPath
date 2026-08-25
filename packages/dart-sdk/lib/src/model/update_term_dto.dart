//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'update_term_dto.g.dart';

/// UpdateTermDto
///
/// Properties:
/// * [name] - Term name
/// * [number] - Term number
/// * [startDate] - Start date
/// * [endDate] - End date
/// * [isCurrent] - Whether this is the current term
@BuiltValue()
abstract class UpdateTermDto
    implements Built<UpdateTermDto, UpdateTermDtoBuilder> {
  /// Term name
  @BuiltValueField(wireName: r'name')
  String? get name;

  /// Term number
  @BuiltValueField(wireName: r'number')
  num? get number;

  /// Start date
  @BuiltValueField(wireName: r'start_date')
  String? get startDate;

  /// End date
  @BuiltValueField(wireName: r'end_date')
  String? get endDate;

  /// Whether this is the current term
  @BuiltValueField(wireName: r'is_current')
  bool? get isCurrent;

  UpdateTermDto._();

  factory UpdateTermDto([void updates(UpdateTermDtoBuilder b)]) =
      _$UpdateTermDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UpdateTermDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UpdateTermDto> get serializer =>
      _$UpdateTermDtoSerializer();
}

class _$UpdateTermDtoSerializer implements PrimitiveSerializer<UpdateTermDto> {
  @override
  final Iterable<Type> types = const [UpdateTermDto, _$UpdateTermDto];

  @override
  final String wireName = r'UpdateTermDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UpdateTermDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.name != null) {
      yield r'name';
      yield serializers.serialize(
        object.name,
        specifiedType: const FullType(String),
      );
    }
    if (object.number != null) {
      yield r'number';
      yield serializers.serialize(
        object.number,
        specifiedType: const FullType(num),
      );
    }
    if (object.startDate != null) {
      yield r'start_date';
      yield serializers.serialize(
        object.startDate,
        specifiedType: const FullType(String),
      );
    }
    if (object.endDate != null) {
      yield r'end_date';
      yield serializers.serialize(
        object.endDate,
        specifiedType: const FullType(String),
      );
    }
    if (object.isCurrent != null) {
      yield r'is_current';
      yield serializers.serialize(
        object.isCurrent,
        specifiedType: const FullType(bool),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    UpdateTermDto object, {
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
    required UpdateTermDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.name = valueDes;
          break;
        case r'number':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.number = valueDes;
          break;
        case r'start_date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.startDate = valueDes;
          break;
        case r'end_date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.endDate = valueDes;
          break;
        case r'is_current':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.isCurrent = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  UpdateTermDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UpdateTermDtoBuilder();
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
