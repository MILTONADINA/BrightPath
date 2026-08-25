//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'check_in_visitor_dto.g.dart';

/// CheckInVisitorDto
///
/// Properties:
/// * [visitorName] - Visitor full name
/// * [visitorPhone] - Visitor phone number
/// * [purpose] - Purpose of the visit
/// * [visiting] - Person/office being visited
/// * [vehicleRegistration] - Vehicle registration, if any
@BuiltValue()
abstract class CheckInVisitorDto
    implements Built<CheckInVisitorDto, CheckInVisitorDtoBuilder> {
  /// Visitor full name
  @BuiltValueField(wireName: r'visitor_name')
  String get visitorName;

  /// Visitor phone number
  @BuiltValueField(wireName: r'visitor_phone')
  String? get visitorPhone;

  /// Purpose of the visit
  @BuiltValueField(wireName: r'purpose')
  String get purpose;

  /// Person/office being visited
  @BuiltValueField(wireName: r'visiting')
  String? get visiting;

  /// Vehicle registration, if any
  @BuiltValueField(wireName: r'vehicle_registration')
  String? get vehicleRegistration;

  CheckInVisitorDto._();

  factory CheckInVisitorDto([void updates(CheckInVisitorDtoBuilder b)]) =
      _$CheckInVisitorDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CheckInVisitorDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CheckInVisitorDto> get serializer =>
      _$CheckInVisitorDtoSerializer();
}

class _$CheckInVisitorDtoSerializer
    implements PrimitiveSerializer<CheckInVisitorDto> {
  @override
  final Iterable<Type> types = const [CheckInVisitorDto, _$CheckInVisitorDto];

  @override
  final String wireName = r'CheckInVisitorDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CheckInVisitorDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'visitor_name';
    yield serializers.serialize(
      object.visitorName,
      specifiedType: const FullType(String),
    );
    if (object.visitorPhone != null) {
      yield r'visitor_phone';
      yield serializers.serialize(
        object.visitorPhone,
        specifiedType: const FullType(String),
      );
    }
    yield r'purpose';
    yield serializers.serialize(
      object.purpose,
      specifiedType: const FullType(String),
    );
    if (object.visiting != null) {
      yield r'visiting';
      yield serializers.serialize(
        object.visiting,
        specifiedType: const FullType(String),
      );
    }
    if (object.vehicleRegistration != null) {
      yield r'vehicle_registration';
      yield serializers.serialize(
        object.vehicleRegistration,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    CheckInVisitorDto object, {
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
    required CheckInVisitorDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'visitor_name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.visitorName = valueDes;
          break;
        case r'visitor_phone':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.visitorPhone = valueDes;
          break;
        case r'purpose':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.purpose = valueDes;
          break;
        case r'visiting':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.visiting = valueDes;
          break;
        case r'vehicle_registration':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.vehicleRegistration = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CheckInVisitorDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CheckInVisitorDtoBuilder();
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
