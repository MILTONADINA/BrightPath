//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'amend_hostel_dto.g.dart';

/// AmendHostelDto
///
/// Properties:
/// * [hostelName]
/// * [hostelType]
/// * [location]
/// * [messAttached]
@BuiltValue()
abstract class AmendHostelDto
    implements Built<AmendHostelDto, AmendHostelDtoBuilder> {
  @BuiltValueField(wireName: r'hostel_name')
  String? get hostelName;

  @BuiltValueField(wireName: r'hostel_type')
  String? get hostelType;

  @BuiltValueField(wireName: r'location')
  String? get location;

  @BuiltValueField(wireName: r'mess_attached')
  bool? get messAttached;

  AmendHostelDto._();

  factory AmendHostelDto([void updates(AmendHostelDtoBuilder b)]) =
      _$AmendHostelDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AmendHostelDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AmendHostelDto> get serializer =>
      _$AmendHostelDtoSerializer();
}

class _$AmendHostelDtoSerializer
    implements PrimitiveSerializer<AmendHostelDto> {
  @override
  final Iterable<Type> types = const [AmendHostelDto, _$AmendHostelDto];

  @override
  final String wireName = r'AmendHostelDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AmendHostelDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.hostelName != null) {
      yield r'hostel_name';
      yield serializers.serialize(
        object.hostelName,
        specifiedType: const FullType(String),
      );
    }
    if (object.hostelType != null) {
      yield r'hostel_type';
      yield serializers.serialize(
        object.hostelType,
        specifiedType: const FullType(String),
      );
    }
    if (object.location != null) {
      yield r'location';
      yield serializers.serialize(
        object.location,
        specifiedType: const FullType(String),
      );
    }
    if (object.messAttached != null) {
      yield r'mess_attached';
      yield serializers.serialize(
        object.messAttached,
        specifiedType: const FullType(bool),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    AmendHostelDto object, {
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
    required AmendHostelDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'hostel_name':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.hostelName = valueDes;
          break;
        case r'hostel_type':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.hostelType = valueDes;
          break;
        case r'location':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.location = valueDes;
          break;
        case r'mess_attached':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.messAttached = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AmendHostelDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AmendHostelDtoBuilder();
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
